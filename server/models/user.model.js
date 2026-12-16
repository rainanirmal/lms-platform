import mongoose from "mongoose";
import bycrypt from "bcryptjs";
import crypto from "crypto";

const userSchema = new mongoose.Schema({

    name: {
        type: String,
        required: [true, "Please provide a name"],
        trim: true,
        maxlength: [40, "Name should not be more than 40 characters"],
    },
    email: {
        type: String,
        required: [true, "Please provide an email"],
        trim: true,
        unique: true,
        lowercase: true,
        match: [
            /^(([^<>()[\]\\.,;:\s@"]+(\.[^<>()[\]\\.,;:\s@"]+)*)|(".+"))@((\[[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}])|(([a-zA-Z\-0-9]+\.)+[a-zA-Z]{2,}))$/,
            "Please provide a valid email", 
        ],
    },
    password: {
        type: String,
        required: [true, "Please provide a password"],
        minlength: [6, "Password should be at least 6 characters"],
        select: false,
    },
    role: {
        type: String,
        enum: {
            values: ["student", "admin", "instructor"],
            message: "Role must be either student, admin, or instructor",
        },
        default: "student",
    },
    avatar: {
        type: String,
        default: "default-avatar.png",
    },
    bio: {
        type: String,
        maxlength: [500, "Bio should not be more than 500 characters"],
    },
    enrolledCourses: [{
        course: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Course",
        },
        enrolledAt: {
            type: Date,
            default: Date.now,
        }
    }],
    createdCourses: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: "Course",
    }],
    resetPasswordToken: String,
    resetPasswordExpire: Date,
    lastActive: {
       type: Date,
       default: Date.now, 
    }
}, { timestamps: true, toJSON: {virtuals:true}, toObject: {virtuals:true} });

// hashing the password
userSchema.pre("save", async function (next) {

    if(!this.isModified("password")){
        return next();
    }

    this.password = await bycrypt.hash(this.password,12)
    next();
});

// compare password
userSchema.methods.comparePassword = async function(enteredPassword) {
    return await bycrypt.compare(enteredPassword, this.password);
}

userSchema.methods.getResetPasswordToken = function() {

    const resetToken = crypto.randomBytes(20).toString("hex");
    this.resetPasswordToken = crypto.createHash("sha256").update(resetToken).digest("hex");
    this.resetPasswordExpire = Date.now() + 10 * 60 * 1000; // 10 minutes
    return resetToken;
}

userSchema.methods.updateLastActive = function() {
    this.lastActive = Date.now()
    return this.lastActive({validateBeforeSave: false})
}

// virtual field for total enrolled courses
userSchema.virtual('totalEnrolledCourses').get(function(){
    return this.enrolledCourses.length
})

export const User = mongoose.model("User", userSchema);