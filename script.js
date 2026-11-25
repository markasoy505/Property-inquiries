import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";
import { SUPABASE_ANON_KEY, SUPABASE_URL } from "./supabase-config.js";

const form = document.querySelector("#inquiry-form");
const success = document.querySelector("#success");
const formMessage = document.querySelector("#form-message");
const submitButton = document.querySelector("#submit-button");
const anotherInquiry = document.querySelector("#another-inquiry");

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

function validateForm() {
  let valid = true;
  form.querySelectorAll(".question-card").forEach(clearInvalid);

  for (const field of ["name", "phone", "email", "preferred_unit", "visit_date", "visit_time"]) {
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

  if (!supabase) {
    formMessage.textContent = "The form is not connected yet. Please finish the Supabase setup before sharing it.";
    return;
  }

  submitButton.disabled = true;
  submitButton.textContent = "Sending...";
  const inquiry = {
    name: form.elements.name.value.trim(),
    phone: form.elements.phone.value.trim(),
    email: form.elements.email.value.trim(),
    preferred_unit: form.elements.preferred_unit.value.trim(),
    visit_date: form.elements.visit_date.value,
    visit_time: form.elements.visit_time.value,
    consent: form.elements.consent.checked,
  };

  let error;
  try {
    ({ error } = await supabase.from("property_inquiries").insert(inquiry));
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
  });
});

anotherInquiry.addEventListener("click", () => {
  success.hidden = true;
  form.hidden = false;
  window.scrollTo({ top: 0, behavior: "smooth" });
});
