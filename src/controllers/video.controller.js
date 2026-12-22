import mongoose, { isValidObjectId } from "mongoose";
import { Video } from "../models/video.model.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { uploadToCloudinary, deleteFromCloudinary } from "../utils/cloudinary.js";

const ALLOWED_SORT_FIELDS = ["createdAt", "views", "duration", "title"];

const getAllVideos = asyncHandler(async (req, res) => {
    const {
        page = 1,
        limit = 10,
        query,
        sortBy = "createdAt",
        sortType = "desc",
        userId
    } = req.query;

    const match = {
        isPublished: true
    };

    if (query?.trim()) {
        match.title = {
            $regex: query.trim(),
            $options: "i"
        };
    }

    if (userId) {
        if (!isValidObjectId(userId)) {
            throw new ApiError(400, "Invalid userId");
        }
        match.owner = new mongoose.Types.ObjectId(userId);
    }

    const safeSortBy = ALLOWED_SORT_FIELDS.includes(sortBy) ? sortBy : "createdAt";
    const safeSortType = sortType === "asc" ? 1 : -1;

    const aggregate = Video.aggregate([
        { $match: match },
        {
            $lookup: {
                from: "users",
                localField: "owner",
                foreignField: "_id",
                as: "owner",
                pipeline: [
                    {
                        $project: {
                            username: 1,
                            fullName: 1,
                            avatar: 1
                        }
                    }
                ]
            }
        },
        {
            $addFields: {
                owner: { $first: "$owner" }
            }
        },
        {
            $sort: {
                [safeSortBy]: safeSortType
            }
        }
    ]);

    const options = {
        page: Math.max(1, Number(page) || 1),
        limit: Math.min(100, Math.max(1, Number(limit) || 10))
    };

    const videos = await Video.aggregatePaginate(aggregate, options);

    return res.status(200).json(
        new ApiResponse(200, videos, "Videos fetched successfully")
    );
});

const publishAVideo = asyncHandler(async (req, res) => {
    const { title, description } = req.body;

    if (!title?.trim() || !description?.trim()) {
        throw new ApiError(400, "Title and description are required");
    }

    const videoLocalPath = req.files?.videoFile?.[0]?.path;
    const thumbnailLocalPath = req.files?.thumbnail?.[0]?.path;

    if (!videoLocalPath) {
        throw new ApiError(400, "Video file is required");
    }

    if (!thumbnailLocalPath) {
        throw new ApiError(400, "Thumbnail is required");
    }

    const videoUpload = await uploadToCloudinary(videoLocalPath);
    const thumbnailUpload = await uploadToCloudinary(thumbnailLocalPath);

    if (!videoUpload?.secure_url && !videoUpload?.url) {
        throw new ApiError(500, "Failed to upload video");
    }

    if (!thumbnailUpload?.secure_url && !thumbnailUpload?.url) {
        if (videoUpload.public_id) {
            await deleteFromCloudinary(videoUpload.public_id, "video");
        }
        throw new ApiError(500, "Failed to upload thumbnail");
    }

    const video = await Video.create({
        title: title.trim(),
        description: description.trim(),
        videoFile: videoUpload.secure_url || videoUpload.url,
        videoPublicId: videoUpload.public_id || "",
        thumbnail: thumbnailUpload.secure_url || thumbnailUpload.url,
        thumbnailPublicId: thumbnailUpload.public_id || "",
        duration: videoUpload.duration || 0,
        owner: req.user._id
    });

    const createdVideo = await Video.findById(video._id);
    if (!createdVideo) {
        throw new ApiError(500, "Something went wrong while publishing video");
    }

    return res.status(201).json(
        new ApiResponse(201, createdVideo, "Video published successfully")
    );
});

const getVideoById = asyncHandler(async (req, res) => {
    const { videoId } = req.params;

    if (!isValidObjectId(videoId)) {
        throw new ApiError(400, "Invalid video ID");
    }

    const video = await Video.findById(videoId).populate(
        "owner",
        "username fullName avatar"
    );

    if (!video) {
        throw new ApiError(404, "Video not found");
    }

    return res.status(200).json(
        new ApiResponse(200, video, "Video fetched successfully")
    );
});

const updateVideo = asyncHandler(async (req, res) => {
    const { videoId } = req.params;
    const { title, description } = req.body;

    if (!isValidObjectId(videoId)) {
        throw new ApiError(400, "Invalid video ID");
    }

    const video = await Video.findById(videoId);

    if (!video) {
        throw new ApiError(404, "Video not found");
    }

    if (video.owner.toString() !== req.user._id.toString()) {
        throw new ApiError(403, "Unauthorized to update this video");
    }

    if (title?.trim()) video.title = title.trim();
    if (description?.trim()) video.description = description.trim();

    const oldThumbnailPublicId = video.thumbnailPublicId;
    const thumbnailLocalPath = req.file?.path;

    if (thumbnailLocalPath) {
        const thumbnailUpload = await uploadToCloudinary(thumbnailLocalPath);

        if (!thumbnailUpload?.secure_url && !thumbnailUpload?.url) {
            throw new ApiError(500, "Thumbnail upload failed");
        }

        video.thumbnail = thumbnailUpload.secure_url || thumbnailUpload.url;
        video.thumbnailPublicId = thumbnailUpload.public_id || "";
    }

    const updatedVideo = await video.save();

    if (thumbnailLocalPath && oldThumbnailPublicId) {
        await deleteFromCloudinary(oldThumbnailPublicId, "image");
    }

    return res.status(200).json(
        new ApiResponse(200, updatedVideo, "Video updated successfully")
    );
});

const deleteVideo = asyncHandler(async (req, res) => {
    const { videoId } = req.params;

    if (!isValidObjectId(videoId)) {
        throw new ApiError(400, "Invalid video ID");
    }

    const video = await Video.findById(videoId);

    if (!video) {
        throw new ApiError(404, "Video not found");
    }

    if (video.owner.toString() !== req.user._id.toString()) {
        throw new ApiError(403, "Unauthorized to delete this video");
    }

    if (video.thumbnailPublicId) {
        await deleteFromCloudinary(video.thumbnailPublicId, "image");
    }

    if (video.videoPublicId) {
        await deleteFromCloudinary(video.videoPublicId, "video");
    }

    await Video.findByIdAndDelete(videoId);

    return res.status(200).json(
        new ApiResponse(200, {}, "Video deleted successfully")
    );
});

const togglePublishStatus = asyncHandler(async (req, res) => {
    const { videoId } = req.params;

    if (!isValidObjectId(videoId)) {
        throw new ApiError(400, "Invalid video ID");
    }

    const video = await Video.findById(videoId);

    if (!video) {
        throw new ApiError(404, "Video not found");
    }

    if (video.owner.toString() !== req.user._id.toString()) {
        throw new ApiError(403, "Unauthorized to change publish status of this video");
    }

    video.isPublished = !video.isPublished;
    await video.save();

    return res.status(200).json(
        new ApiResponse(
            200,
            video,
            `Video is now ${video.isPublished ? "published" : "unpublished"}`
        )
    );
});

export {
    getAllVideos,
    publishAVideo,
    getVideoById,
    updateVideo,
    deleteVideo,
    togglePublishStatus
};
