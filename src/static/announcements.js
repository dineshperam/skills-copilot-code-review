document.addEventListener("DOMContentLoaded", () => {
  const banner = document.getElementById("announcement-banner");
  const activeList = document.getElementById("active-announcements");
  const manageButton = document.getElementById("manage-announcements");
  const dialog = document.getElementById("announcements-dialog");
  const list = document.getElementById("announcements-list");
  const count = document.getElementById("announcements-count");
  const feedback = document.getElementById("announcements-feedback");
  const form = document.getElementById("announcement-form");
  const message = document.getElementById("announcement-message");
  const start = document.getElementById("announcement-start");
  const expiration = document.getElementById("announcement-expiration");
  const formTitle = document.getElementById("announcement-form-title");
  const saveButton = document.getElementById("save-announcement");
  const cancelEdit = document.getElementById("cancel-announcement-edit");
  let editingId = null;

  function showFeedback(text, type = "error") {
    feedback.textContent = text;
    feedback.className = `message ${type}`;
  }

  async function request(url, options) {
    const response = await fetch(url, options);
    const data = await response.json();
    if (!response.ok) {
      throw new Error(typeof data.detail === "string" ? data.detail : "Please check your input and try again.");
    }
    return data;
  }

  function resetForm() {
    form.reset();
    editingId = null;
    formTitle.textContent = "Create announcement";
    saveButton.textContent = "Publish announcement";
    cancelEdit.classList.add("hidden");
  }

  function formatDate(value) {
    return new Intl.DateTimeFormat(undefined, {
      month: "short", day: "numeric", year: "numeric", timeZone: "UTC"
    }).format(new Date(`${value}T00:00:00Z`));
  }

  function statusFor(item) {
    const today = new Date().toISOString().slice(0, 10);
    if (item.expiration_date < today) return "Expired";
    if (item.start_date && item.start_date > today) return "Scheduled";
    return "Live";
  }

  async function loadActive() {
    try {
      const announcements = await request("/announcements");
      activeList.replaceChildren();
      announcements.forEach((item) => {
        const row = document.createElement("li");
        row.textContent = item.message;
        activeList.appendChild(row);
      });
      banner.classList.toggle("hidden", announcements.length === 0);
    } catch (error) {
      console.error("Could not load announcements:", error);
      activeList.replaceChildren();
      const row = document.createElement("li");
      row.textContent = "Announcements are temporarily unavailable.";
      activeList.appendChild(row);
      banner.classList.remove("hidden");
    }
  }

  function renderAnnouncements(announcements) {
    list.replaceChildren();
    count.textContent = `${announcements.length} total`;
    if (!announcements.length) {
      const empty = document.createElement("p");
      empty.className = "announcements-empty";
      empty.textContent = "No announcements yet. Create one to share an update.";
      list.appendChild(empty);
      return;
    }
    announcements.forEach((item) => {
      const card = document.createElement("article");
      card.className = "announcement-card";
      const status = document.createElement("span");
      status.className = `announcement-status ${statusFor(item).toLowerCase()}`;
      status.textContent = statusFor(item);
      const text = document.createElement("p");
      text.className = "announcement-card-message";
      text.textContent = item.message;
      const dates = document.createElement("p");
      dates.className = "announcement-card-dates";
      dates.textContent = `${item.start_date ? `From ${formatDate(item.start_date)} · ` : ""}Through ${formatDate(item.expiration_date)} UTC`;
      const actions = document.createElement("div");
      actions.className = "announcement-card-actions";
      const edit = document.createElement("button");
      edit.type = "button";
      edit.className = "secondary-button";
      edit.textContent = "Edit";
      edit.setAttribute("aria-label", `Edit announcement: ${item.message}`);
      edit.addEventListener("click", () => {
        editingId = item.id;
        message.value = item.message;
        start.value = item.start_date || "";
        expiration.value = item.expiration_date;
        formTitle.textContent = "Edit announcement";
        saveButton.textContent = "Save changes";
        cancelEdit.classList.remove("hidden");
        feedback.classList.add("hidden");
        message.focus();
      });
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "delete-announcement";
      remove.textContent = "Delete";
      remove.setAttribute("aria-label", `Delete announcement: ${item.message}`);
      remove.addEventListener("click", async () => {
        if (!window.confirm("Delete this announcement? This cannot be undone.")) return;
        remove.disabled = true;
        try {
          await request(`/announcements/${encodeURIComponent(item.id)}`, { method: "DELETE" });
          if (editingId === item.id) resetForm();
          try {
            await Promise.all([loadAll(), loadActive()]);
            showFeedback("Announcement deleted.", "success");
          } catch (error) {
            showFeedback("Announcement deleted, but the list could not be refreshed. Reopen this dialog.");
          }
        } catch (error) {
          showFeedback(error.message);
        } finally {
          remove.disabled = false;
        }
      });
      actions.append(edit, remove);
      card.append(status, text, dates, actions);
      list.appendChild(card);
    });
  }

  async function loadAll() {
    const announcements = await request("/announcements/all");
    renderAnnouncements(announcements);
  }

  window.addEventListener("auth-changed", (event) => {
    manageButton.classList.toggle("hidden", !event.detail);
    if (!event.detail && dialog.open) dialog.close();
  });

  manageButton.addEventListener("click", async () => {
    resetForm();
    feedback.classList.add("hidden");
    list.textContent = "Loading announcements…";
    count.textContent = "";
    dialog.showModal();
    try {
      await loadAll();
    } catch (error) {
      list.textContent = "Could not load announcements.";
      showFeedback(error.message);
    }
  });
  document.getElementById("close-announcements").addEventListener("click", () => dialog.close());
  cancelEdit.addEventListener("click", resetForm);
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (start.value && start.value > expiration.value) {
      showFeedback("Start date must be on or before the expiration date.");
      return;
    }
    if (!message.value.trim()) {
      showFeedback("Please enter a message.");
      message.focus();
      return;
    }
    saveButton.disabled = true;
    try {
      await request(editingId ? `/announcements/${encodeURIComponent(editingId)}` : "/announcements", {
        method: editingId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: message.value.trim(),
          start_date: start.value || null,
          expiration_date: expiration.value
        })
      });
      resetForm();
      try {
        await Promise.all([loadAll(), loadActive()]);
        showFeedback("Announcement saved.", "success");
      } catch (error) {
        showFeedback("Announcement saved, but the list could not be refreshed. Reopen this dialog.");
      }
    } catch (error) {
      showFeedback(error.message);
    } finally {
      saveButton.disabled = false;
    }
  });

  loadActive();
  setInterval(loadActive, 60 * 1000);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) loadActive();
  });
});
