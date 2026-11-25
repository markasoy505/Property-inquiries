import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";
import { SUPABASE_ANON_KEY, SUPABASE_URL } from "./supabase-config.js";

const isConfigured = SUPABASE_URL.startsWith("https://") && !SUPABASE_URL.includes("YOUR_PROJECT")
  && !SUPABASE_ANON_KEY.includes("YOUR_SUPABASE");
const supabase = isConfigured ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY) : null;
const loginPanel = document.querySelector("#login-panel");
const dashboard = document.querySelector("#dashboard");
const loginForm = document.querySelector("#login-form");
const loginMessage = document.querySelector("#login-message");
const dashboardMessage = document.querySelector("#dashboard-message");
const inquiriesList = document.querySelector("#inquiries-list");

function showMessage(element, message) {
  element.textContent = message;
}

function showAdmin(isSignedIn) {
  loginPanel.hidden = isSignedIn;
  dashboard.hidden = !isSignedIn;
  if (isSignedIn) loadInquiries();
}

function addDetail(list, label, value) {
  const item = document.createElement("div");
  item.className = "inquiry-detail";
  const term = document.createElement("span");
  term.className = "inquiry-detail-label";
  term.textContent = label;
  const description = document.createElement("span");
  description.className = "inquiry-detail-value";
  description.textContent = value || "—";
  item.append(term, description);
  list.append(item);
}

async function loadInquiries() {
  showMessage(dashboardMessage, "Loading inquiries...");
  inquiriesList.replaceChildren();

  try {
    const { data, error } = await supabase
      .from("property_inquiries")
      .select("id, created_at, name, phone, email, preferred_unit, visit_date, visit_time, preferred_location, availability")
      .order("created_at", { ascending: false })
      .limit(500);

    if (error) {
      console.error("Could not load inquiries:", error);
      const code = error.code ? ` (${error.code})` : "";
      showMessage(dashboardMessage, `Could not load inquiries${code}: ${error.message}`);
      return;
    }

    if (!data.length) {
      showMessage(dashboardMessage, "No inquiries yet.");
      return;
    }

    for (const inquiry of data) {
      const folder = document.createElement("details");
      folder.className = "inquiry-folder";
      const summary = document.createElement("summary");
      const nameLabel = document.createElement("span");
      nameLabel.className = "inquiry-name";
      nameLabel.textContent = inquiry.name || "New inquiry";
      const visitDateLabel = document.createElement("time");
      visitDateLabel.className = "inquiry-visit-date";
      if (inquiry.visit_date) visitDateLabel.dateTime = inquiry.visit_date;
      visitDateLabel.textContent = [
        inquiry.visit_date ? formatVisitDate(inquiry.visit_date) : "",
        inquiry.visit_time ? formatVisitTime(inquiry.visit_time) : "",
      ].filter(Boolean).join(" · ") || "No visit scheduled";
      summary.append(nameLabel, visitDateLabel);

      const folderContents = document.createElement("div");
      folderContents.className = "inquiry-folder-content";
      const card = document.createElement("article");
      card.className = "inquiry-card";
      const details = document.createElement("div");
      details.className = "inquiry-details";
      const submittedAt = new Date(inquiry.created_at);
      if (!Number.isNaN(submittedAt.getTime())) {
        addDetail(details, "Inquiry received", submittedAt.toLocaleString());
      }
      addDetail(details, "Contact number", inquiry.phone);
      addDetail(details, "Email", inquiry.email);
      addDetail(details, "Preferred unit", inquiry.preferred_unit);
      addDetail(details, "Visit date", formatVisitDate(inquiry.visit_date));
      addDetail(details, "Visit time", formatVisitTime(inquiry.visit_time));
      if (inquiry.preferred_location) addDetail(details, "Previous preferred location", inquiry.preferred_location);
      if (inquiry.availability) addDetail(details, "Previous availability preference", inquiry.availability);
      const deleteButton = document.createElement("button");
      deleteButton.className = "delete-inquiry-button";
      deleteButton.type = "button";
      deleteButton.dataset.inquiryId = inquiry.id;
      deleteButton.textContent = "Delete inquiry";
      card.append(details, deleteButton);
      folderContents.append(card);

      folder.append(summary, folderContents);
      inquiriesList.append(folder);
    }
    showMessage(dashboardMessage, `${data.length} recent inquiry${data.length === 1 ? "" : "ies"}.`);
  } catch (error) {
    console.error("Could not load inquiries:", error);
    const message = error instanceof Error ? error.message : "Unexpected network error.";
    showMessage(dashboardMessage, `Could not load inquiries: ${message}`);
  }
}

function formatVisitDate(value) {
  if (!value) return "";
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" });
}

function formatVisitTime(value) {
  if (!value) return "";
  const date = new Date(`1970-01-01T${value}`);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}

inquiriesList.addEventListener("click", async (event) => {
  if (!(event.target instanceof Element)) return;
  const button = event.target.closest(".delete-inquiry-button");
  if (!button) return;

  const name = button.closest(".inquiry-folder").querySelector(".inquiry-name").textContent;
  if (!window.confirm(`Delete the inquiry from ${name}? This cannot be undone.`)) return;

  button.disabled = true;
  showMessage(dashboardMessage, "Deleting inquiry...");

  try {
    const { data, error } = await supabase
      .from("property_inquiries")
      .delete()
      .eq("id", button.dataset.inquiryId)
      .select("id")
      .single();

    if (error) {
      console.error("Could not delete inquiry:", error);
      const code = error.code ? ` (${error.code})` : "";
      showMessage(dashboardMessage, `Could not delete inquiry${code}: ${error.message}`);
      button.disabled = false;
      return;
    }

    if (!data) {
      showMessage(dashboardMessage, "The inquiry was not found or you do not have permission to delete it.");
      button.disabled = false;
      return;
    }

    await loadInquiries();
  } catch (error) {
    console.error("Could not delete inquiry:", error);
    const message = error instanceof Error ? error.message : "Unexpected network error.";
    showMessage(dashboardMessage, `Could not delete inquiry: ${message}`);
    button.disabled = false;
  }
});

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!supabase) {
    showMessage(loginMessage, "This dashboard is not connected yet. Finish the Supabase setup first.");
    return;
  }
  const button = document.querySelector("#login-button");
  button.disabled = true;
  showMessage(loginMessage, "Signing in...");

  const { error } = await supabase.auth.signInWithPassword({
    email: loginForm.elements.email.value.trim(),
    password: loginForm.elements.password.value,
  });

  button.disabled = false;
  if (error) {
    console.error("Admin sign-in failed:", error.message);
    showMessage(loginMessage, "Sign-in failed. Check your email and password.");
    return;
  }

  loginForm.reset();
  showMessage(loginMessage, "");
  showAdmin(true);
});

document.querySelector("#refresh-button").addEventListener("click", loadInquiries);

document.querySelector("#signout-button").addEventListener("click", async () => {
  const { error } = await supabase.auth.signOut();
  if (error) {
    console.error("Admin sign-out failed:", error.message);
    showMessage(dashboardMessage, "Could not sign out. Please try again.");
    return;
  }
  showAdmin(false);
  showMessage(loginMessage, "You have signed out.");
});

if (supabase) {
  supabase.auth.onAuthStateChange((event, session) => {
    if (event === "INITIAL_SESSION" || event === "SIGNED_OUT") {
      window.setTimeout(() => showAdmin(Boolean(session)), 0);
    }
  });
} else {
  showMessage(loginMessage, "This dashboard is not connected yet. Finish the Supabase setup first.");
}
