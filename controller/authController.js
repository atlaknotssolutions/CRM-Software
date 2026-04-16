


// import bcrypt from "bcryptjs";
// import Employee from "../models/Employee.js";
// import Department from "../models/Department.js";
// import jwt from "jsonwebtoken";
// import crypto from "crypto";
// import getLoginMailOptions from "../Email/login.js";
// import getRegisterMailOptions from "../Email/register.js";
// import getPasswordResetMailOptions from "../Email/password.js";
// import getPasswordChangeConfirmationMailOptions from "../Email/passwordReset.js";
// import transporter from "../Email/nodemailer.js";
// import { recalcDepartmentStats } from "../utils/departmentStats.js";
// import redisClient from "../config/redis.js";

// // Generate unique JWT ID (jti) for future token blacklisting
// const generateJti = () => crypto.randomBytes(16).toString('hex');

// // ====================== REGISTER ======================
// export const register = async (req, res) => {
//   try {
//     const { name, email, role, department, departmentId, password, confirmPassword, avatar } = req.body;

//     if (!name || !email || !role || !password || !confirmPassword || (!department && !departmentId)) {
//       return res.status(400).json({ status: false, message: "All fields are required" });
//     }

//     const existing = await Employee.findOne({ email });
//     if (existing) {
//       return res.status(400).json({ status: false, message: "Employee already exist" });
//     }

//     if (password !== confirmPassword) {
//       return res.status(400).json({ status: false, message: "Passwords do not match" });
//     }

//     // Resolve department document
//     let depDoc = null;
//     if (departmentId) depDoc = await Department.findById(departmentId);
//     else if (department) depDoc = await Department.findOne({ name: department });
//     if (!depDoc) {
//       return res.status(400).json({ status: false, message: "Invalid department" });
//     }

//     const salt = await bcrypt.genSalt(10);
//     const hashedPassword = await bcrypt.hash(password, salt);

//     const user = new Employee({
//       name,
//       email,
//       role,
//       department: depDoc._id,
//       password: hashedPassword,
//       profileImage: avatar,
//     });
//     await user.save();

//     // Increment department count
//     await Department.findByIdAndUpdate(depDoc._id, { $inc: { employeeCount: 1 } });
//     // Recalculate stats
//     await recalcDepartmentStats(depDoc._id);

//     const token = jwt.sign(
//       { _id: user._id, role: user.role },
//       process.env.JWT_SECRET,
//       { expiresIn: "7d" }
//     );

//     transporter.sendMail(
//       getRegisterMailOptions(user.email, user.name),
//       (err, info) => {
//         if (err) {
//           console.error("Error sending email:", err);
//         } else {
//           console.log("Email sent:", info.response);
//         }
//       }
//     );

//     // Return populated user for client convenience
//     const populated = await Employee.findById(user._id).populate({ path: 'department', select: 'name' });

//     res.status(201).json({
//       status: true,
//       message: "Employee registered successfully",
//       data: {
//         user: populated,
//         token,
//       },
//     });
//   } catch (error) {
//     console.error(error);
//     res.status(500).json({ status: false, message: "Internal server error" });
//   }
// };

// // ====================== LOGIN with Redis Rate Limiting ======================
// export const login = async (req, res) => {
//   const { email, password, role } = req.body;
//   try {
//     if (!email || !password || !role) {
//       return res.status(400).json({
//         status: false,
//         message: "All fields are required",
//       });
//     }

//     // Rate limiting using Redis (5 attempts in 15 minutes)
//     const rateKey = `login_rate:${email}`;
//     const attempts = await redisClient.incr(rateKey);
//     if (attempts === 1) {
//       await redisClient.expire(rateKey, 15 * 60); // 15 minutes
//     }

//     if (attempts > 5) {
//       return res.status(429).json({
//         status: false,
//         message: "Too many login attempts. Try again after 15 minutes.",
//       });
//     }

//     const user = await Employee.findOne({ email });
//     if (!user) {
//       return res.status(400).json({
//         status: false,
//         message: "User doesn't exist",
//       });
//     }

//     // Check if role matches
//     if (user.role !== role) {
//       return res.status(403).json({
//         status: false,
//         message: `Role mismatch. You are registered as '${user.role}'.`,
//       });
//     }

//     const isMatch = await bcrypt.compare(password, user.password);
//     if (!isMatch) {
//       return res.status(400).json({
//         status: false,
//         message: "Invalid credentials",
//       });
//     }

//     // Reset rate limit on successful login
//     await redisClient.del(rateKey);

//     const token = jwt.sign(
//       { _id: user._id, role: user.role },
//       process.env.JWT_SECRET,
//       {
//         expiresIn: "7d",
//       }
//     );

//     transporter.sendMail(
//       getLoginMailOptions(user.email, user.name),
//       (err, info) => {
//         if (err) {
//           console.error("Error sending email:", err);
//         } else {
//           console.log("Email sent:", info.response);
//         }
//       }
//     );

//     res.status(200).json({
//       status: true,
//       message: "Login successful",
//       data: {
//         user,
//         token,
//       },
//     });
//   } catch (error) {
//     console.error(error);
//     res.status(500).json({
//       status: false,
//       message: "Internal server error",
//     });
//   }
// };

// // ====================== FORGET PASSWORD (OTP stored in Redis) ======================
// export const forgetPasswordRequest = async (req, res) => {
//   const { email } = req.body;
//   try {
//     if (!email) {
//       return res.status(400).json({
//         status: false,
//         message: "Email is required",
//       });
//     }

//     const user = await Employee.findOne({ email });
//     if (!user) {
//       return res.status(400).json({
//         status: false,
//         message: "User doesn't exist",
//       });
//     }

//     // Generate 6-digit OTP
//     const otp = Math.floor(100000 + Math.random() * 900000).toString();

//     // Save OTP in Redis with 10 minutes expiry
//     await redisClient.set(`otp:${email}`, otp, "EX", 10 * 60);

//     transporter.sendMail(
//       getPasswordResetMailOptions(user.email, user.name, otp),
//       (err, info) => {
//         if (err) {
//           console.error("Error sending email:", err);
//         } else {
//           console.log("Email sent:", info.response);
//         }
//       }
//     );

//     res.status(200).json({
//       status: true,
//       message: "OTP sent to your email",
//     });
//   } catch (error) {
//     console.error(error);
//     res.status(500).json({
//       status: false,
//       message: "Internal server error",
//     });
//   }
// };

// // ====================== VERIFY OTP (from Redis) ======================
// export const verifyOTP = async (req, res) => {
//   const { email, otp } = req.body;
//   try {
//     if (!email || !otp) {
//       return res.status(400).json({
//         status: false,
//         message: "Email and OTP are required",
//       });
//     }

//     const user = await Employee.findOne({ email });
//     if (!user) {
//       return res.status(400).json({
//         status: false,
//         message: "User doesn't exist",
//       });
//     }

//     // Get OTP from Redis
//     const storedOtp = await redisClient.get(`otp:${email}`);

//     if (!storedOtp || String(storedOtp) !== String(otp).trim()) {
//       return res.status(400).json({
//         status: false,
//         message: "Invalid or expired OTP",
//       });
//     }

//     // Clear OTP after successful verification
//     await redisClient.del(`otp:${email}`);

//     // Generate a secure reset token (valid for 15 minutes)
//     const resetToken = jwt.sign(
//       { _id: user._id, role: user.role },
//       process.env.JWT_SECRET,
//       { expiresIn: "15m" }
//     );

//     res.status(200).json({
//       status: true,
//       message: "OTP verified successfully",
//       resetToken,
//     });
//   } catch (error) {
//     console.error("verifyOTP error:", error);
//     res.status(500).json({
//       status: false,
//       message: "Internal server error",
//     });
//   }
// };

// // ====================== RESET PASSWORD ======================
// export const resetPassword = async (req, res) => {
//   const { resetToken, newPassword, confirmNewPassword } = req.body;
//   try {
//     if (!resetToken || !newPassword || !confirmNewPassword) {
//       return res.status(400).json({
//         status: false,
//         message: "All fields are required",
//       });
//     }

//     if (newPassword !== confirmNewPassword) {
//       return res.status(400).json({
//         status: false,
//         message: "New passwords do not match",
//       });
//     }

//     // Verify the reset token
//     let decoded;
//     try {
//       decoded = jwt.verify(resetToken, process.env.JWT_SECRET);
//     } catch (err) {
//       return res.status(400).json({
//         status: false,
//         message: "Invalid or expired reset token",
//       });
//     }

//     const user = await Employee.findById(decoded._id);
//     if (!user) {
//       return res.status(400).json({
//         status: false,
//         message: "User doesn't exist",
//       });
//     }

//     const salt = await bcrypt.genSalt(10);
//     const hashedPassword = await bcrypt.hash(newPassword, salt);
//     user.password = hashedPassword;
//     await user.save();

//     transporter.sendMail(
//       getPasswordChangeConfirmationMailOptions(user.email, user.name),
//       (err, info) => {
//         if (err) {
//           console.error("Error sending email:", err);
//         } else {
//           console.log("Email sent:", info.response);
//         }
//       }
//     );

//     res.status(200).json({
//       status: true,
//       message: "Password changed successfully",
//     });
//   } catch (error) {
//     console.error(error);
//     res.status(500).json({
//       status: false,
//       message: "Internal server error",
//     });
//   }
// };

// // ====================== CHANGE PASSWORD ======================
// export const changePassword = async (req, res) => {
//   const { id } = req.params;
//   const { oldPassword, newPassword, confirmPassword } = req.body;

//   try {
//     if (!oldPassword || !newPassword || !confirmPassword) {
//       return res.status(400).json({
//         status: false,
//         message: "All fields are required",
//       });
//     }

//     if (newPassword !== confirmPassword) {
//       return res.status(400).json({
//         status: false,
//         message: "New passwords do not match",
//       });
//     }

//     const user = await Employee.findById(id);
//     if (!user) {
//       return res.status(400).json({
//         status: false,
//         message: "User doesn't exist",
//       });
//     }

//     const isMatch = await bcrypt.compare(oldPassword, user.password);
//     if (!isMatch) {
//       return res.status(400).json({
//         status: false,
//         message: "Old password is incorrect",
//       });
//     }

//     const salt = await bcrypt.genSalt(10);
//     const hashedPassword = await bcrypt.hash(newPassword, salt);
//     user.password = hashedPassword;
//     await user.save();

//     transporter.sendMail(
//       getPasswordChangeConfirmationMailOptions(user.email, user.name),
//       (err, info) => {
//         if (err) {
//           console.error("Error sending email:", err);
//         } else {
//           console.log("Email sent:", info.response);
//         }
//       }
//     );

//     res.status(200).json({
//       status: true,
//       message: "Password changed successfully",
//     });
//   } catch (error) {
//     console.error(error);
//     res.status(500).json({
//       status: false,
//       message: "Internal server error",
//     });
//   }
// };

const bcrypt = require("bcryptjs");
const Employee = require("../models/Employee");
const Department = require("../models/Department");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const getLoginMailOptions = require("../Email/login");
const getRegisterMailOptions = require("../Email/register");
const getPasswordResetMailOptions = require("../Email/password");
const getPasswordChangeConfirmationMailOptions = require("../Email/passwordReset");
const transporter = require("../Email/nodemailer");
const { recalcDepartmentStats } = require("../utils/departmentStats");
const redisClient = require("../config/redis");

// Generate unique JWT ID (jti) for future token blacklisting
const generateJti = () => crypto.randomBytes(16).toString('hex');

// ====================== REGISTER ======================
const register = async (req, res) => {
  try {
    const { name, email, role, department, departmentId, password, confirmPassword, avatar } = req.body;

    if (!name || !email || !role || !password || !confirmPassword || (!department && !departmentId)) {
      return res.status(400).json({ status: false, message: "All fields are required" });
    }

    const existing = await Employee.findOne({ email });
    if (existing) {
      return res.status(400).json({ status: false, message: "Employee already exist" });
    }

    if (password !== confirmPassword) {
      return res.status(400).json({ status: false, message: "Passwords do not match" });
    }

    // Resolve department document
    let depDoc = null;
    if (departmentId) depDoc = await Department.findById(departmentId);
    else if (department) depDoc = await Department.findOne({ name: department });
    if (!depDoc) {
      return res.status(400).json({ status: false, message: "Invalid department" });
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const user = new Employee({
      name,
      email,
      role,
      department: depDoc._id,
      password: hashedPassword,
      profileImage: avatar,
    });
    await user.save();

    // Increment department count
    await Department.findByIdAndUpdate(depDoc._id, { $inc: { employeeCount: 1 } });
    // Recalculate stats
    await recalcDepartmentStats(depDoc._id);

    const token = jwt.sign(
      { _id: user._id, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: "7d" }
    );

    transporter.sendMail(
      getRegisterMailOptions(user.email, user.name),
      (err, info) => {
        if (err) {
          console.error("Error sending email:", err);
        } else {
          console.log("Email sent:", info.response);
        }
      }
    );

    // Return populated user for client convenience
    const populated = await Employee.findById(user._id).populate({ path: 'department', select: 'name' });

    res.status(201).json({
      status: true,
      message: "Employee registered successfully",
      data: {
        user: populated,
        token,
      },
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ status: false, message: "Internal server error" });
  }
};

// ====================== LOGIN with Redis Rate Limiting ======================
const login = async (req, res) => {
  const { email, password, role } = req.body;
  try {
    if (!email || !password || !role) {
      return res.status(400).json({
        status: false,
        message: "All fields are required",
      });
    }

    // Rate limiting using Redis (5 attempts in 15 minutes)
    const rateKey = `login_rate:${email}`;
    const attempts = await redisClient.incr(rateKey);
    if (attempts === 1) {
      await redisClient.expire(rateKey, 15 * 60); // 15 minutes
    }

    if (attempts > 5) {
      return res.status(429).json({
        status: false,
        message: "Too many login attempts. Try again after 15 minutes.",
      });
    }

    const user = await Employee.findOne({ email });
    if (!user) {
      return res.status(400).json({
        status: false,
        message: "User doesn't exist",
      });
    }

    // Check if role matches
    if (user.role !== role) {
      return res.status(403).json({
        status: false,
        message: `Role mismatch. You are registered as '${user.role}'.`,
      });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(400).json({
        status: false,
        message: "Invalid credentials",
      });
    }

    // Reset rate limit on successful login
    await redisClient.del(rateKey);

    const token = jwt.sign(
      { _id: user._id, role: user.role },
      process.env.JWT_SECRET,
      {
        expiresIn: "7d",
      }
    );

    transporter.sendMail(
      getLoginMailOptions(user.email, user.name),
      (err, info) => {
        if (err) {
          console.error("Error sending email:", err);
        } else {
          console.log("Email sent:", info.response);
        }
      }
    );

    res.status(200).json({
      status: true,
      message: "Login successful",
      data: {
        user,
        token,
      },
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      status: false,
      message: "Internal server error",
    });
  }
};

// ====================== FORGET PASSWORD (OTP stored in Redis) ======================
const forgetPasswordRequest = async (req, res) => {
  const { email } = req.body;
  try {
    if (!email) {
      return res.status(400).json({
        status: false,
        message: "Email is required",
      });
    }

    const user = await Employee.findOne({ email });
    if (!user) {
      return res.status(400).json({
        status: false,
        message: "User doesn't exist",
      });
    }

    // Generate 6-digit OTP
    const otp = Math.floor(100000 + Math.random() * 900000).toString();

    // Save OTP in Redis with 10 minutes expiry
    await redisClient.set(`otp:${email}`, otp, "EX", 10 * 60);

    transporter.sendMail(
      getPasswordResetMailOptions(user.email, user.name, otp),
      (err, info) => {
        if (err) {
          console.error("Error sending email:", err);
        } else {
          console.log("Email sent:", info.response);
        }
      }
    );

    res.status(200).json({
      status: true,
      message: "OTP sent to your email",
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      status: false,
      message: "Internal server error",
    });
  }
};

// ====================== VERIFY OTP (from Redis) ======================
const verifyOTP = async (req, res) => {
  const { email, otp } = req.body;
  try {
    if (!email || !otp) {
      return res.status(400).json({
        status: false,
        message: "Email and OTP are required",
      });
    }

    const user = await Employee.findOne({ email });
    if (!user) {
      return res.status(400).json({
        status: false,
        message: "User doesn't exist",
      });
    }

    // Get OTP from Redis
    const storedOtp = await redisClient.get(`otp:${email}`);

    if (!storedOtp || String(storedOtp) !== String(otp).trim()) {
      return res.status(400).json({
        status: false,
        message: "Invalid or expired OTP",
      });
    }

    // Clear OTP after successful verification
    await redisClient.del(`otp:${email}`);

    // Generate a secure reset token (valid for 15 minutes)
    const resetToken = jwt.sign(
      { _id: user._id, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: "15m" }
    );

    res.status(200).json({
      status: true,
      message: "OTP verified successfully",
      resetToken,
    });
  } catch (error) {
    console.error("verifyOTP error:", error);
    res.status(500).json({
      status: false,
      message: "Internal server error",
    });
  }
};

// ====================== RESET PASSWORD ======================
const resetPassword = async (req, res) => {
  const { resetToken, newPassword, confirmNewPassword } = req.body;
  try {
    if (!resetToken || !newPassword || !confirmNewPassword) {
      return res.status(400).json({
        status: false,
        message: "All fields are required",
      });
    }

    if (newPassword !== confirmNewPassword) {
      return res.status(400).json({
        status: false,
        message: "New passwords do not match",
      });
    }

    // Verify the reset token
    let decoded;
    try {
      decoded = jwt.verify(resetToken, process.env.JWT_SECRET);
    } catch (err) {
      return res.status(400).json({
        status: false,
        message: "Invalid or expired reset token",
      });
    }

    const user = await Employee.findById(decoded._id);
    if (!user) {
      return res.status(400).json({
        status: false,
        message: "User doesn't exist",
      });
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(newPassword, salt);
    user.password = hashedPassword;
    await user.save();

    transporter.sendMail(
      getPasswordChangeConfirmationMailOptions(user.email, user.name),
      (err, info) => {
        if (err) {
          console.error("Error sending email:", err);
        } else {
          console.log("Email sent:", info.response);
        }
      }
    );

    res.status(200).json({
      status: true,
      message: "Password changed successfully",
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      status: false,
      message: "Internal server error",
    });
  }
};

// ====================== CHANGE PASSWORD ======================
const changePassword = async (req, res) => {
  const { id } = req.params;
  const { oldPassword, newPassword, confirmPassword } = req.body;

  try {
    if (!oldPassword || !newPassword || !confirmPassword) {
      return res.status(400).json({
        status: false,
        message: "All fields are required",
      });
    }

    if (newPassword !== confirmPassword) {
      return res.status(400).json({
        status: false,
        message: "New passwords do not match",
      });
    }

    const user = await Employee.findById(id);
    if (!user) {
      return res.status(400).json({
        status: false,
        message: "User doesn't exist",
      });
    }

    const isMatch = await bcrypt.compare(oldPassword, user.password);
    if (!isMatch) {
      return res.status(400).json({
        status: false,
        message: "Old password is incorrect",
      });
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(newPassword, salt);
    user.password = hashedPassword;
    await user.save();

    transporter.sendMail(
      getPasswordChangeConfirmationMailOptions(user.email, user.name),
      (err, info) => {
        if (err) {
          console.error("Error sending email:", err);
        } else {
          console.log("Email sent:", info.response);
        }
      }
    );

    res.status(200).json({
      status: true,
      message: "Password changed successfully",
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      status: false,
      message: "Internal server error",
    });
  }
};

// Export all functions
module.exports = {
  register,
  login,
  forgetPasswordRequest,
  verifyOTP,
  resetPassword,
  changePassword,
};