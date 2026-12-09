
const mongoose = require("mongoose");

const registrationSchema = new mongoose.Schema(
    {
        user_id: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        event_id: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Event",
            required: true
        },

        status: {
            type: String,
            enum: ["CONFIRMED", "CANCELLED"],
            default: "CONFIRMED"
        },

        registered_at: {
            type: Date,
            default: Date.now
        }
    },
    {
        timestamps: false
    }
);

// Prevent the same user from registering twice for the same event.
registrationSchema.index(
    { user_id: 1, event_id: 1 },
    { unique: true }
);

module.exports = mongoose.model(
    "Registration",
    registrationSchema
);
