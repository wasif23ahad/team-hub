const cloudinary = require('cloudinary').v2;
const multer = require('multer');
const { CloudinaryStorage } = require('multer-storage-cloudinary');

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key:    process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

// Avatar upload (small, square)
const avatarStorage = new CloudinaryStorage({
  cloudinary,
  params: {
    folder: 'team-hub/avatars',
    allowed_formats: ['jpg', 'jpeg', 'png', 'webp'],
    transformation: [{ width: 200, height: 200, crop: 'fill', gravity: 'face' }],
  },
});

// Announcement attachment upload
const attachmentStorage = new CloudinaryStorage({
  cloudinary,
  params: {
    folder: 'team-hub/attachments',
    allowed_formats: ['jpg', 'jpeg', 'png', 'webp', 'pdf'],
    resource_type: 'auto',
  },
});

const uploadAvatar     = multer({ storage: avatarStorage,     limits: { fileSize: 5 * 1024 * 1024 } });
const uploadAttachment = multer({ storage: attachmentStorage, limits: { fileSize: 20 * 1024 * 1024 } });

module.exports = { cloudinary, uploadAvatar, uploadAttachment };
