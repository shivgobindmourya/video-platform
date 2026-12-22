import { v2 as cloudinary } from "cloudinary";
import fs from "fs";
import path from "path";

const configureCloudinary = () => {
    cloudinary.config({
        cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
        api_key: process.env.CLOUDINARY_API_KEY,
        api_secret: process.env.CLOUDINARY_API_SECRET
    });
};

const cleanupLocalFile = (filePath) => {
    if (!filePath) return;
    const absolutePath = path.resolve(filePath);
    if (fs.existsSync(absolutePath)) {
        fs.unlinkSync(absolutePath);
    }
};

const uploadToCloudinary = async (localFilePath) => {
    try {
        if (!localFilePath) return null;

        configureCloudinary();

        const absolutePath = path.resolve(localFilePath);
        const response = await cloudinary.uploader.upload(absolutePath, {
            resource_type: "auto",
            chunk_size: 6000000
        });

        cleanupLocalFile(absolutePath);
        return response;
    } catch (error) {
        console.error("Cloudinary upload error:", error?.message || error);
        cleanupLocalFile(localFilePath);
        return null;
    }
};

const deleteFromCloudinary = async (publicId, resourceType = "image") => {
    try {
        if (!publicId) return null;

        configureCloudinary();

        return await cloudinary.uploader.destroy(publicId, {
            resource_type: resourceType
        });
    } catch (error) {
        console.error("Cloudinary delete error:", error?.message || error);
        return null;
    }
};

export { uploadToCloudinary, deleteFromCloudinary };