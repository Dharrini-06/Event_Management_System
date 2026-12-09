
const bcrypt = require("bcryptjs");
const User = require("../models/user");

// Normalize email
const normalizeEmail = (email) => email.trim().toLowerCase();

// Validate name
const validateName = (name) =>
    typeof name === "string" && name.trim().length > 0;

// Validate email
const validateEmail = (email) =>
    typeof email === "string" &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());

// Validate password
const validatePassword = (password) =>
    typeof password === "string" && password.length >= 8;

// Return public user details
const toPublicUser = (user) => ({
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role
});

// Register user
const register = async ({ name, email, password, role } = {}) => {

    if (
        !validateName(name) ||
        !validateEmail(email) ||
        !validatePassword(password)
    ) {
        const error = new Error(
            "Name, a valid email, and a password of at least 8 characters are required"
        );
        error.status = 400;
        throw error;
    }

    if (role && role !== "USER") {
        const error = new Error(
            "Organizer accounts cannot be created through public registration"
        );
        error.status = 403;
        throw error;
    }

    const normalizedEmail = normalizeEmail(email);

    const existingUser = await User.findOne({
        email: normalizedEmail
    });

    if (existingUser) {
        const error = new Error(
            "An account with this email already exists"
        );
        error.status = 409;
        throw error;
    }

    const password_hash = await bcrypt.hash(password, 10);

    try {
        const user = await User.create({
            name: name.trim(),
            email: normalizedEmail,
            password_hash,
            role: "USER"
        });

        return toPublicUser(user);

    } catch (error) {

        if (error.code === 11000) {
            const duplicateError = new Error(
                "An account with this email already exists"
            );
            duplicateError.status = 409;
            throw duplicateError;
        }

        throw error;
    }
};

// Login user
const login = async ({ email, password } = {}) => {

    if (
        typeof email !== "string" ||
        typeof password !== "string"
    ) {
        const error = new Error(
            "Email and password are required"
        );
        error.status = 400;
        throw error;
    }

    const user = await User.findOne({
        email: normalizeEmail(email)
    });

    const passwordMatches = user
        ? await bcrypt.compare(password, user.password_hash)
        : false;

    if (!user || !passwordMatches) {
        const error = new Error(
            "Invalid email or password"
        );
        error.status = 401;
        throw error;
    }

    return toPublicUser(user);
};

// Export functions
module.exports = {
    register,
    login
};
