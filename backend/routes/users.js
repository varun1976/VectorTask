const express = require('express');
const router = express.Router();
const { updateUserProfile, getUsers, deleteUser } = require('../controllers/authController');
const { protect, requireGlobalAdmin } = require('../middleware/auth');

router.put('/profile', protect, updateUserProfile);
router.get('/', protect, getUsers);
router.delete('/:id', protect, requireGlobalAdmin, deleteUser);

module.exports = router;
