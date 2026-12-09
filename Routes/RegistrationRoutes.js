const express = require("express");
const mongoose = require("mongoose");
const Event = require("../backend/models/Event");
const Registration = require("../backend/models/Registration");
const { authenticateToken, authorizeRoles } = require("../Middleware/auth");

const router = express.Router();

router.use(authenticateToken);

router.post("/", authorizeRoles("USER"), async (req, res, next) => {
    try {
        const { event_id } = req.body || {};

        if (!mongoose.isValidObjectId(event_id)) {
            return res.status(400).json({ message: "A valid event_id is required" });
        }

        const event = await Event.findOneAndUpdate(
            {
                _id: event_id,
                status: "OPEN",
                $expr: { $lt: ["$registered_count", "$max_capacity"] }
            },
            { $inc: { registered_count: 1 } },
            { new: true, runValidators: true }
        );

        if (!event) {
            const existingEvent = await Event.findById(event_id);

            if (!existingEvent) {
                return res.status(404).json({ message: "Event not found" });
            }

            if (
                existingEvent.status === "OPEN" &&
                existingEvent.registered_count >= existingEvent.max_capacity
            ) {
                await Event.updateOne(
                    {
                        _id: existingEvent._id,
                        status: "OPEN",
                        registered_count: existingEvent.registered_count
                    },
                    { $set: { status: "CLOSED" } }
                );
            }

            return res.status(409).json({ message: "This event is closed or full" });
        }

        let registration;

        try {
            registration = await Registration.create({
                user_id: req.user.id,
                event_id: event._id
            });
        } catch (error) {
            const rollback = await Event.updateOne(
                { _id: event._id, registered_count: { $gt: 0 } },
                { $inc: { registered_count: -1 } }
            );

            if (rollback.modifiedCount !== 1) {
                return next(new Error("Could not restore event capacity after registration failed"));
            }

            if (error.code === 11000) {
                return res.status(409).json({ message: "You are already registered for this event" });
            }

            return next(error);
        }

        if (event.registered_count >= event.max_capacity) {
            await Event.updateOne(
                {
                    _id: event._id,
                    status: "OPEN",
                    registered_count: event.registered_count
                },
                { $set: { status: "CLOSED" } }
            );
        }

        return res.status(201).json({
            message: "Registration successful",
            registration
        });
    } catch (error) {
        return next(error);
    }
});

router.get("/mine", authorizeRoles("USER"), async (req, res, next) => {
    try {
        const registrations = await Registration.find({ user_id: req.user.id })
            .populate("event_id")
            .sort({ registered_at: -1 });

        return res.status(200).json({ registrations });
    } catch (error) {
        return next(error);
    }
});

router.get("/event/:eventId", authorizeRoles("ORGANIZER"), async (req, res, next) => {
    try {
        if (!mongoose.isValidObjectId(req.params.eventId)) {
            return res.status(400).json({ message: "Invalid event ID" });
        }

        const event = await Event.findById(req.params.eventId);

        if (!event) {
            return res.status(404).json({ message: "Event not found" });
        }

        if (event.organizer_id.toString() !== req.user.id) {
            return res.status(403).json({ message: "You can only view registrations for your own events" });
        }

        const registrations = await Registration.find({ event_id: event._id })
            .populate("user_id", "name email")
            .sort({ registered_at: -1 });

        return res.status(200).json({ registrations });
    } catch (error) {
        return next(error);
    }
});

router.patch("/:registrationId/cancel", authorizeRoles("USER"), async (req, res, next) => {
    try {
        if (!mongoose.isValidObjectId(req.params.registrationId)) {
            return res.status(400).json({ message: "Invalid registration ID" });
        }

        const registration = await Registration.findOneAndUpdate(
            {
                _id: req.params.registrationId,
                user_id: req.user.id,
                status: "CONFIRMED"
            },
            { $set: { status: "CANCELLED" } },
            { new: true }
        );

        if (!registration) {
            const existingRegistration = await Registration.findOne({
                _id: req.params.registrationId,
                user_id: req.user.id
            });

            if (!existingRegistration) {
                return res.status(404).json({ message: "Registration not found" });
            }

            return res.status(409).json({ message: "Registration is already cancelled" });
        }

        const eventUpdate = await Event.updateOne(
            { _id: registration.event_id, registered_count: { $gt: 0 } },
            { $inc: { registered_count: -1 } }
        );

        if (eventUpdate.modifiedCount !== 1) {
            await Registration.updateOne(
                { _id: registration._id, status: "CANCELLED" },
                { $set: { status: "CONFIRMED" } }
            );
            return next(new Error("Could not update event capacity while cancelling registration"));
        }

        return res.status(200).json({
            message: "Registration cancelled successfully",
            registration
        });
    } catch (error) {
        return next(error);
    }
});

module.exports = router;