// import mongoose from 'mongoose'
// const departmentSchema = new mongoose.Schema({
//   name: String,
//   description: String,
//   // head: { type: String },
//   head:  { type: mongoose.Schema.Types.ObjectId, ref: 'Employee' },
//   location: { type: String },
//   budget: { type: Number, default: 0 },
//   employeeCount: { type: Number, default: 0 },
//   averageSalary: { type: Number, default: 0 },
//   established: { type: Date, default: Date.now },
// });

// export default mongoose.model("Department", departmentSchema);

const mongoose = require("mongoose");

const departmentSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true
    },
    description: {
      type: String,
      trim: true
    },
    head: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Employee"
    },
    location: {
      type: String,
      trim: true
    },
    budget: {
      type: Number,
      default: 0,
      min: 0
    },
    employeeCount: {
      type: Number,
      default: 0,
      min: 0
    },
    averageSalary: {
      type: Number,
      default: 0,
      min: 0
    },
    established: {
      type: Date,
      default: Date.now
    },
  },
  {
    timestamps: true,   // createdAt aur updatedAt automatically add hoga
  }
);

// Indexes for better query performance
departmentSchema.index({ name: 1 });
departmentSchema.index({ head: 1 });

// Virtual field (optional - agar populated data chahiye)
departmentSchema.virtual('headDetails', {
  ref: 'Employee',
  localField: 'head',
  foreignField: '_id',
  justOne: true
});

// Method to recalculate average salary (agar future mein use karna ho)
departmentSchema.methods.recalculateStats = async function () {
  const Employee = mongoose.model("Employee");
  const result = await Employee.aggregate([
    { $match: { department: this._id, status: "active" } },
    {
      $group: {
        _id: null,
        count: { $sum: 1 },
        avgSalary: { $avg: "$salary" }
      }
    }
  ]);

  if (result.length > 0) {
    this.employeeCount = result[0].count;
    this.averageSalary = result[0].avgSalary || 0;
  } else {
    this.employeeCount = 0;
    this.averageSalary = 0;
  }

  await this.save();
};

const Department = mongoose.model("Department", departmentSchema);

module.exports = Department;