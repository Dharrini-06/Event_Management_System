const express = require("express");
const mongoose = require("mongoose");
const Event = require("../backend/models/Event");
const Registration = require("../backend/models/Registration");
const { authenticateToken, authorizeRoles } = require("../Middleware/auth");

const router = express.Router();

router.use(authenticateToken);

const isValidId = (id) => mongoose.isValidObjectId(id);
const hasOwn = (object, key) => Object.prototype.hasOwnProperty.call(object, key);

const addAvailability = (event) => {
    const data = event.toObject();
    return {
        ...data,
        available_capacity: Math.max(0, data.max_capacity - data.registered_count)
    };
};

const getOwnedEvent = async (eventId, userId) => {
    const event = await Event.findById(eventId);

    if (!event) {
        return { error: { status: 404, message: "Event not found" } };
    }

    if (event.organizer_id.toString() !== userId) {
        return { error: { status: 403, message: "You can only manage your own events" } };
    }

    return { event };
};

router.get("/", async (req, res, next) => {
    try {
        const events =
            req.user.role === "ORGANIZER"
                ? await Event.find({ organizer_id: req.user.id }).sort({ event_date: 1 })
                : await Event.find({
                    status: "OPEN",
                    $expr: { $lt: ["$registered_count", "$max_capacity"] }
                }).sort({ event_date: 1 });

        return res.status(200).json({ events: events.map(addAvailability) });
    } catch (error) {
        return next(error);
    }
});

router.post("/", authorizeRoles("ORGANIZER"), async (req, res, next) => {
    try {
        const body = req.body || {};
        const { title, description = "", event_date, max_capacity } = body;

        if (
            typeof title !== "string" ||
            !title.trim() ||
            typeof description !== "string" ||
            typeof event_date !== "string" ||
            !Number.isFinite(Date.parse(event_date)) ||
            !Number.isInteger(max_capacity) ||
            max_capacity < 1
        ) {
            return res.status(400).json({
                message: "A title, description, valid event date, and positive integer capacity are required"
            });
        }

        const event = await Event.create({
            title: title.trim(),
            description,
            event_date: new Date(event_date),
            max_capacity,
            organizer_id: req.user.id
        });

        return res.status(201).json({
            message: "Event created successfully",
            event: addAvailability(event)
        });
    } catch (error) {
        return next(error);
    }
});

router.get("/:id", async (req, res, next) => {
    try {
        if (!isValidId(req.params.id)) {
            return res.status(400).json({ message: "Invalid event ID" });
        }

        const event = await Event.findById(req.params.id);

        if (!event) {
            return res.status(404).json({ message: "Event not found" });
        }

        return res.status(200).json({ event: addAvailability(event) });
    } catch (error) {
        return next(error);
    }
});

router.patch("/:id", authorizeRoles("ORGANIZER"), async (req, res, next) => {
    try {
        if (!isValidId(req.params.id)) {
            return res.status(400).json({ message: "Invalid event ID" });
        }

        const result = await getOwnedEvent(req.params.id, req.user.id);

        if (result.error) {
            return res.status(result.error.status).json({ message: result.error.message });
        }

        const event = result.event;
        const body = req.body || {};

        if (hasOwn(body, "title")) {
            if (typeof body.title !== "string" || !body.title.trim()) {
                return res.status(400).json({ message: "Title must be a non-empty string" });
            }
            event.title = body.title.trim();
        }

        if (hasOwn(body, "description")) {
            if (typeof body.description !== "string") {
                return res.status(400).json({ message: "Description must be a string" });
            }
            event.description = body.description;
        }

        if (hasOwn(body, "event_date")) {
            if (
                typeof body.event_date !== "string" ||
                !Number.isFinite(Date.parse(body.event_date))
            ) {
                return res.status(400).json({ message: "A valid event date is required" });
            }
            event.event_date = new Date(body.event_date);
        }

        if (hasOwn(body, "max_capacity")) {
            if (
                !Number.isInteger(body.max_capacity) ||
                body.max_capacity < event.registered_count ||
                body.max_capacity < 1
            ) {
                return res.status(400).json({
                    message: "Capacity must be a positive integer no lower than the current registration count"
                });
            }
            event.max_capacity = body.max_capacity;
        }

        if (hasOwn(body, "status")) {
            if (!["OPEN", "CLOSED"].includes(body.status)) {
                return res.status(400).json({ message: "Status must be OPEN or CLOSED" });
            }
            if (body.status === "OPEN" && event.registered_count >= event.max_capacity) {
                return res.status(409).json({ message: "A full event cannot be reopened" });
            }
            event.status = body.status;
        }

        if (event.registered_count >= event.max_capacity) {
            event.status = "CLOSED";
        }

        await event.save();

        return res.status(200).json({
            message: "Event updated successfully",
            event: addAvailability(event)
        });
    } catch (error) {
        return next(error);
    }
});

router.delete("/:id", authorizeRoles("ORGANIZER"), async (req, res, next) => {
    try {
        if (!isValidId(req.params.id)) {
            return res.status(400).json({ message: "Invalid event ID" });
        }

        const result = await getOwnedEvent(req.params.id, req.user.id);

        if (result.error) {
            return res.status(result.error.status).json({ message: result.error.message });
        }

        const hasRegistrations = await Registration.exists({ event_id: result.event._id });

        if (hasRegistrations) {
            return res.status(409).json({
                message: "Events with registrations cannot be deleted; close the event instead"
            });
        }

        await result.event.deleteOne();
        return res.status(200).json({ message: "Event deleted successfully" });
    } catch (error) {
        return next(error);
    }
});

module.exports = router;