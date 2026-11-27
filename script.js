import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";
import { SUPABASE_ANON_KEY, SUPABASE_URL } from "./supabase-config.js";

const form = document.querySelector("#inquiry-form");
const success = document.querySelector("#success");
const formMessage = document.querySelector("#form-message");
const submitButton = document.querySelector("#submit-button");
const anotherInquiry = document.querySelector("#another-inquiry");
const formToken = new URLSearchParams(window.location.search).get("ref");
const phoneWidget = window.intlTelInput(form.elements.phone, {
  initialCountry: "ph",
  countryOrder: ["ph"],
  countrySearch: false,
  separateDialCode: true,
  loadUtils: () => import("https://cdn.jsdelivr.net/npm/intl-tel-input@29.5.12/dist/js/utils.js"),
});
let phoneUtilsReady = false;

const isConfigured = SUPABASE_URL.startsWith("https://") && !SUPABASE_URL.includes("YOUR_PROJECT")
  && !SUPABASE_ANON_KEY.includes("YOUR_SUPABASE");
const supabase = isConfigured ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY) : null;

const today = new Date();
form.elements.visit_date.min = [
  today.getFullYear(),
  String(today.getMonth() + 1).padStart(2, "0"),
  String(today.getDate()).padStart(2, "0"),
].join("-");

function setInvalid(element, message) {
  const card = element.closest(".question-card");
  card.classList.add("invalid");
  const error = card.querySelector(".error");
  if (error) error.textContent = message;
}

function clearInvalid(card) {
  card.classList.remove("invalid");
  const error = card.querySelector(".error");
  if (error) error.textContent = "";
}

function formatName(value) {
  const parts = value.split(",").map((part) => part.trim());
  if (parts.length < 2 || parts.length > 3 || !parts[0] || !parts[1]) return null;
  return parts.filter(Boolean).join(", ");
}

function isFieldValid(input) {
  if (input.name === "name") return Boolean(formatName(input.value));
  if (input.name === "phone") return phoneUtilsReady && phoneWidget.isValidNumber();
  if (input.type === "checkbox") return input.checked;
  if (!input.value.trim() || !input.validity.valid) return false;
  if (input.name === "visit_date" && input.value < input.min) return false;
  return true;
}

function updateRequiredIndicator(input) {
  const marker = input.closest(".question-card").querySelector(".required");
  if (marker) marker.hidden = isFieldValid(input);
}

function updateRequiredIndicators() {
  for (const input of form.querySelectorAll(".question-card [required]")) {
    updateRequiredIndicator(input);
  }
}

for (const input of form.querySelectorAll(".question-card [required]")) {
  input.addEventListener("input", () => updateRequiredIndicator(input));
  input.addEventListener("change", () => updateRequiredIndicator(input));
}

phoneWidget.promise.then(() => {
  phoneUtilsReady = true;
  updateRequiredIndicator(form.elements.phone);
}).catch((error) => {
  console.error("Could not load phone number validation:", error);
});

function validateForm() {
  let valid = true;
  form.querySelectorAll(".question-card").forEach(clearInvalid);

  const nameInput = form.elements.name;
  if (!formatName(nameInput.value)) {
    setInvalid(nameInput, "Enter last name, first name, and an optional middle initial, separated by commas.");
    valid = false;
  }

  for (const field of ["phone", "email", "preferred_unit", "visit_date", "visit_time"]) {
    const input = form.elements[field];
    if (!input.value.trim()) {
      setInvalid(input, "This is required.");
      valid = false;
    } else if (field === "email" && !input.validity.valid) {
      setInvalid(input, "Enter a valid email address.");
      valid = false;
    } else if (field === "visit_date" && input.value < input.min) {
      setInvalid(input, "Choose today or a future date.");
      valid = false;
    }
  }

  const consent = form.elements.consent;
  if (!consent.checked) {
    setInvalid(consent, "Please agree before sending your inquiry.");
    valid = false;
  }

  return valid;
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  formMessage.textContent = "";

  if (!validateForm()) {
    form.querySelector(".invalid")?.scrollIntoView({ behavior: "smooth", block: "center" });
    return;
  }

  let phoneNumber;
  try {
    await phoneWidget.promise;
    if (!phoneWidget.isValidNumber()) {
      setInvalid(form.elements.phone, "Enter a valid phone number for the selected country.");
      form.elements.phone.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    phoneNumber = phoneWidget.getNumber();
  } catch (error) {
    console.error("Could not validate phone number:", error);
    formMessage.textContent = "Phone number validation is unavailable right now. Please try again later.";
    return;
  }

  if (!supabase) {
    formMessage.textContent = "The form is not connected yet. Please finish the Supabase setup before sharing it.";
    return;
  }

  submitButton.disabled = true;
  submitButton.textContent = "Sending...";
  const inquiry = {
    name: formatName(form.elements.name.value),
    phone: phoneNumber,
    email: form.elements.email.value.trim(),
    preferred_unit: form.elements.preferred_unit.value.trim(),
    visit_date: form.elements.visit_date.value,
    visit_time: form.elements.visit_time.value,
    consent: form.elements.consent.checked,
  };

  let error;
  try {
    if (formToken) {
      ({ error } = await supabase.rpc("submit_property_inquiry", {
        p_form_token: formToken,
        p_name: inquiry.name,
        p_phone: inquiry.phone,
        p_email: inquiry.email,
        p_preferred_unit: inquiry.preferred_unit,
        p_visit_date: inquiry.visit_date,
        p_visit_time: inquiry.visit_time,
        p_consent: inquiry.consent,
      }));
    } else {
      ({ error } = await supabase.from("property_inquiries").insert(inquiry));
    }
  } catch (requestError) {
    console.error("Could not save inquiry:", requestError);
    formMessage.textContent = "We couldn’t send your inquiry right now. Please try again later.";
    return;
  } finally {
    submitButton.disabled = false;
    submitButton.textContent = "Send inquiry";
  }

  if (error) {
    console.error("Could not save inquiry:", error.message);
    const code = error.code ? ` (${error.code})` : "";
    formMessage.textContent = `We couldn’t send your inquiry right now${code}. Please try again later.`;
    return;
  }

  form.reset();
  form.hidden = true;
  success.hidden = false;
  window.scrollTo({ top: 0, behavior: "smooth" });
});

form.addEventListener("reset", () => {
  window.setTimeout(() => {
    form.querySelectorAll(".question-card").forEach(clearInvalid);
    formMessage.textContent = "";
    updateRequiredIndicators();
  });
});

anotherInquiry.addEventListener("click", () => {
  success.hidden = true;
  form.hidden = false;
  window.scrollTo({ top: 0, behavior: "smooth" });
});
