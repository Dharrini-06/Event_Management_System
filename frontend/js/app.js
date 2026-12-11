const API_URL = "http://localhost:5000";

const state = {
    mode: "login",
    token: localStorage.getItem("token"),
    user: JSON.parse(localStorage.getItem("user") || "null")
};

const elements = {
    authView: document.querySelector("#authView"),
    eventsView: document.querySelector("#eventsView"),
    createEventView: document.querySelector("#createEventView"),
    registrationsView: document.querySelector("#registrationsView"),
    navActions: document.querySelector("#navActions"),
    alert: document.querySelector("#alert")
};

function showAlert(message, type = "success") {
    elements.alert.textContent = message;
    elements.alert.className = `alert ${type}`;
    window.clearTimeout(showAlert.timer);
    showAlert.timer = window.setTimeout(() => {
        elements.alert.className = "alert";
    }, 4000);
}

async function api(path, options = {}) {
    const headers = { "Content-Type": "application/json", ...(options.headers || {}) };
    if (state.token) headers.Authorization = `Bearer ${state.token}`;

    const response = await fetch(`${API_URL}${path}`, { ...options, headers });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.message || "Something went wrong");
    return data;
}

function showPage(page) {
    ["authView", "eventsView", "createEventView", "registrationsView"].forEach((id) => {
        elements[id].classList.add("hidden");
    });

    if (page === "auth") elements.authView.classList.remove("hidden");
    if (page === "events") elements.eventsView.classList.remove("hidden");
    if (page === "create") elements.createEventView.classList.remove("hidden");
    if (page === "registrations") elements.registrationsView.classList.remove("hidden");
}

function renderNav() {
    if (!state.user) {
        elements.navActions.innerHTML = `<button class="primary-button" type="button" data-page="auth">Sign in</button>`;
        return;
    }

    const registrationLink = state.user.role === "USER"
        ? `<button class="secondary-button" type="button" data-page="registrations">My registrations</button>`
        : "";

    elements.navActions.innerHTML = `
        ${registrationLink}
        <button class="secondary-button" type="button" data-page="events">Events</button>
        <button class="danger-button" id="logoutButton" type="button">Logout</button>
    `;
}

function setAuthMode(mode) {
    state.mode = mode;
    document.querySelector("#loginTab").classList.toggle("active", mode === "login");
    document.querySelector("#registerTab").classList.toggle("active", mode === "register");
    document.querySelector("#nameField").classList.toggle("hidden", mode === "login");
    document.querySelector("#name").required = mode === "register";
    document.querySelector("#password").autocomplete = mode === "login" ? "current-password" : "new-password";
    document.querySelector("#authTitle").textContent = mode === "login" ? "Welcome back" : "Create your account";
    document.querySelector("#authSubmit").textContent = mode === "login" ? "Login" : "Register";
}

async function handleAuth(event) {
    event.preventDefault();
    const email = document.querySelector("#email").value.trim();
    const password = document.querySelector("#password").value;

    const body = state.mode === "register"
        ? { name: document.querySelector("#name").value.trim(), email, password }
        : { email, password };

    try {
        const data = await api(`/api/auth/${state.mode}`, {
            method: "POST",
            body: JSON.stringify(body)
        });
        state.token = data.token;
        state.user = data.user;
        localStorage.setItem("token", state.token);
        localStorage.setItem("user", JSON.stringify(state.user));
        document.querySelector("#authForm").reset();
        renderNav();
        showAlert(data.message);
        await loadEvents();
    } catch (error) {
        showAlert(error.message, "error");
    }
}

function formatDate(value) {
    return new Intl.DateTimeFormat("en", {
        dateStyle: "medium",
        timeStyle: "short"
    }).format(new Date(value));
}

async function loadEvents() {
    showPage("events");
    const grid = document.querySelector("#eventsGrid");
    grid.innerHTML = `<div class="empty-state">Loading events...</div>`;

    try {
        const data = await api("/api/events");
        document.querySelector("#eventsHeading").textContent =
            state.user?.role === "ORGANIZER" ? "My events" : "Available events";

        const createButton = document.querySelector("#createEventButton");
        createButton.classList.toggle("hidden", state.user?.role !== "ORGANIZER");

        if (!data.events.length) {
            grid.innerHTML = `<div class="empty-state">No events are available.</div>`;
            return;
        }

        grid.innerHTML = data.events.map((event) => {
            const organizerActions = state.user?.role === "ORGANIZER"
                ? `
                    <button class="secondary-button event-status-button" data-event-id="${event._id}" data-status="${event.status === "OPEN" ? "CLOSED" : "OPEN"}">
                        ${event.status === "OPEN" ? "Close" : "Open"}
                    </button>
                    <button class="danger-button delete-event-button" data-event-id="${event._id}">Delete</button>
                `
                : `<button class="primary-button register-button" data-event-id="${event._id}" ${event.status !== "OPEN" ? "disabled" : ""}>Register</button>`;

            return `
                <article class="event-card">
                    <span class="status ${event.status === "CLOSED" ? "closed" : ""}">${event.status}</span>
                    <h2>${escapeHtml(event.title)}</h2>
                    <p>${escapeHtml(event.description || "No description provided.")}</p>
                    <div class="event-meta">
                        <span>${formatDate(event.event_date)}</span>
                        <span>${event.available_capacity} spots left</span>
                    </div>
                    <div class="button-row" style="margin-top:18px">${organizerActions}</div>
                </article>
            `;
        }).join("");
    } catch (error) {
        grid.innerHTML = `<div class="empty-state">${escapeHtml(error.message)}</div>`;
        showAlert(error.message, "error");
    }
}

async function loadRegistrations() {
    showPage("registrations");
    const grid = document.querySelector("#registrationsGrid");
    grid.innerHTML = `<div class="empty-state">Loading registrations...</div>`;

    try {
        const data = await api("/api/registrations/mine");
        const active = data.registrations.filter((item) => item.status === "CONFIRMED");

        if (!active.length) {
            grid.innerHTML = `<div class="empty-state">You have not registered for any events.</div>`;
            return;
        }

        grid.innerHTML = active.map((item) => {
            const event = item.event_id;
            return `
                <article class="event-card">
                    <span class="status">CONFIRMED</span>
                    <h2>${escapeHtml(event.title)}</h2>
                    <p>${escapeHtml(event.description || "")}</p>
                    <div class="event-meta"><span>${formatDate(event.event_date)}</span></div>
                    <button class="danger-button cancel-registration-button" data-registration-id="${item._id}" style="margin-top:18px">Cancel registration</button>
                </article>
            `;
        }).join("");
    } catch (error) {
        grid.innerHTML = `<div class="empty-state">${escapeHtml(error.message)}</div>`;
        showAlert(error.message, "error");
    }
}

async function createEvent(event) {
    event.preventDefault();
    const body = {
        title: document.querySelector("#eventTitle").value.trim(),
        description: document.querySelector("#eventDescription").value.trim(),
        event_date: document.querySelector("#eventDate").value,
        max_capacity: Number(document.querySelector("#eventCapacity").value)
    };

    try {
        const data = await api("/api/events", {
            method: "POST",
            body: JSON.stringify(body)
        });
        document.querySelector("#createEventForm").reset();
        showAlert(data.message);
        await loadEvents();
    } catch (error) {
        showAlert(error.message, "error");
    }
}

function escapeHtml(value) {
    const element = document.createElement("div");
    element.textContent = value == null ? "" : String(value);
    return element.innerHTML;
}

document.querySelector("#loginTab").addEventListener("click", () => setAuthMode("login"));
document.querySelector("#registerTab").addEventListener("click", () => setAuthMode("register"));
document.querySelector("#authForm").addEventListener("submit", handleAuth);
document.querySelector("#createEventForm").addEventListener("submit", createEvent);

document.addEventListener("click", async (event) => {
    const pageButton = event.target.closest("[data-page]");
    if (pageButton) {
        const page = pageButton.dataset.page;
        if (page === "auth") showPage("auth");
        if (page === "events") {
            if (!state.user) showPage("auth");
            else await loadEvents();
        }
        if (page === "create") showPage("create");
        if (page === "registrations") await loadRegistrations();
    }

    if (event.target.id === "logoutButton") {
        state.token = null;
        state.user = null;
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        renderNav();
        setAuthMode("login");
        showPage("auth");
    }

    if (event.target.id === "createEventButton") {
        showPage("create");
    }

    const registerButton = event.target.closest(".register-button");
    if (registerButton) {
        try {
            const data = await api("/api/registrations", {
                method: "POST",
                body: JSON.stringify({ event_id: registerButton.dataset.eventId })
            });
            showAlert(data.message);
            await loadEvents();
        } catch (error) {
            showAlert(error.message, "error");
        }
    }

    const cancelButton = event.target.closest(".cancel-registration-button");
    if (cancelButton) {
        if (!window.confirm("Cancel this registration?")) return;
        try {
            const data = await api(`/api/registrations/${cancelButton.dataset.registrationId}/cancel`, {
                method: "PATCH"
            });
            showAlert(data.message);
            await loadRegistrations();
        } catch (error) {
            showAlert(error.message, "error");
        }
    }

    const statusButton = event.target.closest(".event-status-button");
    if (statusButton) {
        try {
            const data = await api(`/api/events/${statusButton.dataset.eventId}`, {
                method: "PATCH",
                body: JSON.stringify({ status: statusButton.dataset.status })
            });
            showAlert(data.message);
            await loadEvents();
        } catch (error) {
            showAlert(error.message, "error");
        }
    }

    const deleteButton = event.target.closest(".delete-event-button");
    if (deleteButton) {
        if (!window.confirm("Delete this event?")) return;
        try {
            const data = await api(`/api/events/${deleteButton.dataset.eventId}`, {
                method: "DELETE"
            });
            showAlert(data.message);
            await loadEvents();
        } catch (error) {
            showAlert(error.message, "error");
        }
    }
});

renderNav();
setAuthMode("login");

if (state.user && state.token) {
    loadEvents();
} else {
    showPage("auth");
}
