const mongoose = require('mongoose');

const tableSchema = new mongoose.Schema(
  {
    tableNo: {
      type: Number,
      required: [true, 'Table number is required'],
      unique: true,
    },
    capacity: {
      type: Number,
      default: 4,
    },
    qrCodeUrl: {
      type: String,
      default: '',
    },
    status: {
      type: String,
      enum: ['available', 'occupied', 'reserved'],
      default: 'available',
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Table', tableSchema);
