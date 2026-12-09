
const jwt = require("jsonwebtoken");
const userService = require("../services/userservices");

// User Login Controller
const loginController = async (req, res) => {
    try {
        const { email, password } = req.body;

        // Check required fields
        if (!email || !password) {
            return res.status(400).json({
                message: "Email and password are required"
            });
        }

        // Verify user credentials
        const userData = await userService.login({
            email,
            password
        });

        // Check JWT secret
        if (!process.env.JWT_SECRET) {
            return res.status(500).json({
                message: "JWT_SECRET is not configured"
            });
        }

        // Generate JWT token
        const token = jwt.sign(
            {
                id: userData.id,
                role: userData.role
            },
            process.env.JWT_SECRET,
            {
                expiresIn: "1d"
            }
        );

        return res.status(200).json({
            message: "Login successful",
            token: token,
            user: userData
        });

    } catch (error) {
        console.error("Login error:", error.message);

        return res.status(error.status || 500).json({
            message: error.message
        });
    }
};

module.exports = {
    loginController
};
