const express = require("express");
const jwt = require("jsonwebtoken");
const userService = require("../services/userservices");

const router = express.Router();

const createToken = (user) =>
    jwt.sign(
        { id: user.id || user._id.toString(), role: user.role },
        process.env.JWT_SECRET,
        { expiresIn: "1d" }
    );

router.post("/register", async (req, res, next) => {
    try {
        if (!process.env.JWT_SECRET) {
            return next(new Error("JWT_SECRET is not configured"));
        }

        const user = await userService.register(req.body);

        return res.status(201).json({
            message: "Registration successful",
            token: createToken(user),
            user
        });
    } catch (error) {
        if (error.status) {
            return res.status(error.status).json({ message: error.message });
        }
        return next(error);
    }
});

router.post("/login", async (req, res, next) => {
    try {
        if (!process.env.JWT_SECRET) {
            return next(new Error("JWT_SECRET is not configured"));
        }

        const user = await userService.login(req.body);

        return res.status(200).json({
            message: "Login successful",
            token: createToken(user),
            user
        });
    } catch (error) {
        if (error.status) {
            return res.status(error.status).json({ message: error.message });
        }
        return next(error);
    }
});

module.exports = router;