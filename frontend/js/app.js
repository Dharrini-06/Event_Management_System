
const API_URL = "http://localhost:5000";

// Application state
const state = {
    mode: "login",
    token: localStorage.getItem("token"),
    user: JSON.parse(localStorage.getItem("user") || "null")
};

// HTML elements
const elements = {
    authView: document.querySelector("#authView"),
    eventsView: document.querySelector("#eventsView"),
    createEventView: document.querySelector("#createEventView"),
    registrationsView: document.querySelector("#registrationsView"),
    navActions: document.querySelector("#navActions"),
    authForm: document.querySelector("#authForm"),
    createEventForm: document.querySelector("#createEventForm"),
    eventsGrid: document.querySelector("#eventsGrid"),
    registrationsGrid: document.querySelector("#registrationsGrid")
};

// Create alert element if it is missing from HTML
let alertBox = document.querySelector("#alert");

if (!alertBox) {
    alertBox = document.createElement("div");
    alertBox.id = "alert";
    alertBox.className = "alert";
    alertBox.setAttribute("role", "status");
    document.querySelector("main").prepend(alertBox);
}

function showAlert(message, type = "success") {
    alertBox.textContent = message || "Request completed.";
    alertBox.className = `alert ${type}`;
}

// API request helper
async function api(path, options = {}) {
    const headers = {
        ...(options.body ? { "Content-Type": "application/json" } : {}),
        ...(options.headers || {})
    };

    if (state.token) {
        headers.Authorization = `Bearer ${state.token}`;
    }

    let response;

    try {
        response = await fetch(`${API_URL}${path}`, {
            ...options,
            headers
        });
    } catch (error) {
        throw new Error(
            "Cannot connect to the backend. Check whether the server is running on port 5000."
        );
    }

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
        throw new Error(data.message || `Request failed (${response.status})`);
    }

    return data;
}

// Page navigation
function showPage(page) {
    [
        "authView",
        "eventsView",
        "createEventView",
        "registrationsView"
    ].forEach(id => {
        elements[id].classList.add("hidden");
    });

    const pageMap = {
        auth: "authView",
        events: "eventsView",
        create: "createEventView",
        registrations: "registrationsView"
    };

    if (pageMap[page]) {
        elements[pageMap[page]].classList.remove("hidden");
    }
}

// Navigation bar
function renderNav() {
    if (!state.user) {
        elements.navActions.innerHTML = `
            <button class="primary-button" type="button" data-page="auth">
                Sign in
            </button>
        `;
        return;
    }

    const isOrganizer = state.user.role === "ORGANIZER";

    elements.navActions.innerHTML = `
        <button class="secondary-button" type="button" data-page="events">
            Events
        </button>

        ${
            isOrganizer
                ? `<button class="primary-button" type="button" data-page="create">
                       Create Event
                   </button>`
                : `<button class="secondary-button" type="button" data-page="registrations">
                       My Registrations
                   </button>`
        }

        <button class="danger-button" id="logoutButton" type="button">
            Logout
        </button>
    `;
}

// Login and registration tabs
function setAuthMode(mode) {
    state.mode = mode;

    document.querySelector("#loginTab").classList.toggle(
        "active",
        mode === "login"
    );

    document.querySelector("#registerTab").classList.toggle(
        "active",
        mode === "register"
    );

    document.querySelector("#nameField").classList.toggle(
        "hidden",
        mode === "login"
    );

    document.querySelector("#name").required = mode === "register";

    document.querySelector("#password").autocomplete =
        mode === "login" ? "current-password" : "new-password";

    document.querySelector("#authTitle").textContent =
        mode === "login" ? "Welcome back" : "Create your account";

    document.querySelector("#authSubmit").textContent =
        mode === "login" ? "Login" : "Register";
}

// Login and registration
async function handleAuth(event) {
    event.preventDefault();

    const email = document.querySelector("#email").value.trim();
    const password = document.querySelector("#password").value;

    const body = state.mode === "register"
        ? {
            name: document.querySelector("#name").value.trim(),
            email,
            password
        }
        : {
            email,
            password
        };

    try {
        const data = await api(`/api/auth/${state.mode}`, {
            method: "POST",
            body: JSON.stringify(body)
        });

        if (!data.token || !data.user) {
            throw new Error("The server did not return a valid login response.");
        }

        state.token = data.token;
        state.user = data.user;

        localStorage.setItem("token", data.token);
        localStorage.setItem("user", JSON.stringify(data.user));

        elements.authForm.reset();

        renderNav();
        showAlert(data.message || "Login successful!");

        await loadEvents();

    } catch (error) {
        showAlert(error.message, "error");
    }
}

// Safe date formatting
function formatDate(value) {
    if (!value) return "Date not available";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return "Date not available";
    }

    return new Intl.DateTimeFormat("en", {
        dateStyle: "medium",
        timeStyle: "short"
    }).format(date);
}

// Load events
async function loadEvents() {
    showPage("events");

    elements.eventsGrid.innerHTML = `
        <div class="empty-state">Loading events...</div>
    `;

    try {
        const data = await api("/api/events");
        const events = Array.isArray(data.events) ? data.events : [];

        if (!events.length) {
            elements.eventsGrid.innerHTML = `
                <div class="empty-state">No events are available.</div>
            `;
            return;
        }

        elements.eventsGrid.innerHTML = events.map(event => {
            const isOrganizer = state.user?.role === "ORGANIZER";

            const actions = isOrganizer
                ? `
                    <button
                        class="secondary-button event-status-button"
                        data-event-id="${escapeHtml(event._id)}"
                        data-status="${event.status === "OPEN" ? "CLOSED" : "OPEN"}">
                        ${event.status === "OPEN" ? "Close Event" : "Open Event"}
                    </button>

                    <button
                        class="danger-button delete-event-button"
                        data-event-id="${escapeHtml(event._id)}">
                        Delete
                    </button>
                `
                : `
                    <button
                        class="primary-button register-button"
                        data-event-id="${escapeHtml(event._id)}"
                        ${event.status !== "OPEN" ? "disabled" : ""}>
                        Register
                    </button>
                `;

            return `
                <article class="event-card">

                    <span class="status ${
                        event.status === "CLOSED" ? "closed" : ""
                    }">
                        ${escapeHtml(event.status || "OPEN")}
                    </span>

                    <h2>${escapeHtml(event.title)}</h2>

                    <p>${escapeHtml(
                        event.description || "No description provided."
                    )}</p>

                    <div class="event-meta">
                        <span>${formatDate(event.event_date)}</span>
                        <span>
                            ${escapeHtml(event.available_capacity ?? "N/A")}
                            spots left
                        </span>
                    </div>

                    <div class="button-row" style="margin-top:18px">
                        ${actions}
                    </div>

                </article>
            `;
        }).join("");

    } catch (error) {
        elements.eventsGrid.innerHTML = `
            <div class="empty-state">
                ${escapeHtml(error.message)}
            </div>
        `;

        showAlert(error.message, "error");
    }
}

// Load user's registrations
async function loadRegistrations() {
    showPage("registrations");

    elements.registrationsGrid.innerHTML = `
        <div class="empty-state">Loading registrations...</div>
    `;

    try {
        const data = await api("/api/registrations/mine");

        const registrations = Array.isArray(data.registrations)
            ? data.registrations
            : [];

        const active = registrations.filter(
            item => item.status === "CONFIRMED"
        );

        if (!active.length) {
            elements.registrationsGrid.innerHTML = `
                <div class="empty-state">
                    You have not registered for any events.
                </div>
            `;
            return;
        }

        elements.registrationsGrid.innerHTML = active.map(item => {
            const event = item.event_id;

            if (!event || typeof event !== "object") {
                return "";
            }

            return `
                <article class="event-card">

                    <span class="status">CONFIRMED</span>

                    <h2>${escapeHtml(event.title)}</h2>

                    <p>${escapeHtml(event.description || "")}</p>

                    <div class="event-meta">
                        <span>${formatDate(event.event_date)}</span>
                    </div>

                    <button
                        class="danger-button cancel-registration-button"
                        data-registration-id="${escapeHtml(item._id)}"
                        style="margin-top:18px">
                        Cancel Registration
                    </button>

                </article>
            `;
        }).join("");

    } catch (error) {
        elements.registrationsGrid.innerHTML = `
            <div class="empty-state">${escapeHtml(error.message)}</div>
        `;

        showAlert(error.message, "error");
    }
}

// Create event
async function createEvent(event) {
    event.preventDefault();

    if (state.user?.role !== "ORGANIZER") {
        showAlert("Only organizers can create events.", "error");
        return;
    }

    const body = {
        title: document.querySelector("#eventTitle").value.trim(),
        description: document.querySelector("#eventDescription").value.trim(),
        event_date: document.querySelector("#eventDate").value,
        max_capacity: Number(
            document.querySelector("#eventCapacity").value
        )
    };

    if (!body.title || !body.description || !body.event_date ||
        !Number.isInteger(body.max_capacity) || body.max_capacity < 1) {
        showAlert("Please enter valid event details and capacity.", "error");
        return;
    }

    try {
        const data = await api("/api/events", {
            method: "POST",
            body: JSON.stringify(body)
        });

        elements.createEventForm.reset();

        showAlert(data.message || "Event created successfully!");

        await loadEvents();

    } catch (error) {
        showAlert(error.message, "error");
    }
}

// Register for an event
async function registerForEvent(button) {
    try {
        button.disabled = true;

        const data = await api("/api/registrations", {
            method: "POST",
            body: JSON.stringify({
                event_id: button.dataset.eventId
            })
        });

        showAlert(data.message || "Registration successful!");

        await loadEvents();

    } catch (error) {
        button.disabled = false;
        showAlert(error.message, "error");
    }
}

// Cancel registration
async function cancelRegistration(button) {
    if (!confirm("Are you sure you want to cancel this registration?")) {
        return;
    }

    try {
        const data = await api(
            `/api/registrations/${button.dataset.registrationId}/cancel`,
            { method: "PATCH" }
        );

        showAlert(data.message || "Registration cancelled.");

        await loadRegistrations();

    } catch (error) {
        showAlert(error.message, "error");
    }
}

// Change event status
async function changeEventStatus(button) {
    try {
        const data = await api(
            `/api/events/${button.dataset.eventId}`,
            {
                method: "PATCH",
                body: JSON.stringify({
                    status: button.dataset.status
                })
            }
        );

        showAlert(data.message || "Event status updated.");

        await loadEvents();

    } catch (error) {
        showAlert(error.message, "error");
    }
}

// Delete event
async function deleteEvent(button) {
    if (!confirm("Are you sure you want to delete this event?")) {
        return;
    }

    try {
        const data = await api(
            `/api/events/${button.dataset.eventId}`,
            { method: "DELETE" }
        );

        showAlert(data.message || "Event deleted successfully.");

        await loadEvents();

    } catch (error) {
        showAlert(error.message, "error");
    }
}

// Escape HTML to prevent HTML injection
function escapeHtml(value) {
    const element = document.createElement("div");

    element.textContent = value == null
        ? ""
        : String(value);

    return element.innerHTML;
}

// Event listeners
document.querySelector("#loginTab").addEventListener("click", () => {
    setAuthMode("login");
});

document.querySelector("#registerTab").addEventListener("click", () => {
    setAuthMode("register");
});

elements.authForm.addEventListener("submit", handleAuth);

elements.createEventForm.addEventListener("submit", createEvent);

// Navigation and action buttons
document.addEventListener("click", async event => {
    const pageButton = event.target.closest("[data-page]");

    if (pageButton) {
        const page = pageButton.dataset.page;

        if (page === "auth") {
            showPage("auth");
        }

        if (page === "events") {
            await loadEvents();
        }

        if (page === "create") {
            if (state.user?.role === "ORGANIZER") {
                showPage("create");
            } else {
                showAlert("Only organizers can create events.", "error");
            }
        }

        if (page === "registrations") {
            await loadRegistrations();
        }
    }

    if (event.target.closest("#logoutButton")) {
        state.token = null;
        state.user = null;

        localStorage.removeItem("token");
        localStorage.removeItem("user");

        renderNav();
        setAuthMode("login");
        showPage("auth");
    }

    const registerButton = event.target.closest(".register-button");

    if (registerButton) {
        await registerForEvent(registerButton);
    }

    const cancelButton = event.target.closest(".cancel-registration-button");

    if (cancelButton) {
        await cancelRegistration(cancelButton);
    }

    const statusButton = event.target.closest(".event-status-button");

    if (statusButton) {
        await changeEventStatus(statusButton);
    }

    const deleteButton = event.target.closest(".delete-event-button");

    if (deleteButton) {
        await deleteEvent(deleteButton);
    }
});

// Initialize application
renderNav();
setAuthMode("login");

if (state.user && state.token) {
    loadEvents();
} else {
    showPage("auth");
}
