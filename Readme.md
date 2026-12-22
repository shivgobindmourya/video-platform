# Video Platform Backend API

A RESTful backend API for a YouTube-style video hosting platform built with **Node.js**, **Express**, **MongoDB (Mongoose)**, **JWT**, **Multer**, and **Cloudinary**.

## Features

- **Authentication & Authorization**: User registration, login, logout, password change, and dual-token JWT authentication (`accessToken` + `refreshToken`) via HTTP-only cookies or `Authorization: Bearer` headers.
- **Media Handling**: File uploads via Multer (collision-safe filenames + 100 MB limit) with Cloudinary storage and automatic cleanup of temporary local files and replaced/deleted remote assets.
- **Videos**: Publish, list (with search, owner filter, whitelisted sorting, and pagination), fetch by ID, update (owner-only), delete (owner-only), and toggle publish status (owner-only).
- **Social Interactions**: Toggle likes on videos/comments/tweets, add/update/delete/list comments, post/manage community tweets, and subscribe/unsubscribe to channels.
- **Playlists**: Create, read, update, delete playlists and add/remove videos with ownership enforcement.
- **Channel Profile & Analytics**: Channel profile aggregation (subscriber count, subscription status, watch history) and creator dashboard stats (total videos, views, likes, subscribers).
- **Centralized Error Handling**: Custom `ApiError` / `ApiResponse` classes, `asyncHandler` wrapper, 404 route handler, and global JSON error middleware.

## Tech Stack

- **Runtime & Framework**: Node.js (ES Modules), Express 4
- **Database**: MongoDB, Mongoose 8, `mongoose-aggregate-paginate-v2`
- **Auth & Security**: JWT (`jsonwebtoken`), `bcrypt`, `cookie-parser`, `cors`
- **File Uploads**: `multer`, Cloudinary v2

## Project Structure

```text
src/
├── app.js                  # Express app, middleware, routes, global error handler
├── constants.js            # Database name constant
├── index.js                # Entry point (loads dotenv, connects DB, starts server)
├── db/
│   └── index.js            # MongoDB connection setup
├── controllers/            # Business logic for each resource
├── middlewares/
│   ├── auth.middleware.js  # JWT verification middleware
│   └── multer.middleware.js# Disk storage upload middleware
├── models/                 # Mongoose schemas (User, Video, Comment, Like, Playlist, Subscription, Tweet)
├── routes/                 # Express routers mounted under /api/v1
└── utils/
    ├── ApiError.js         # Standardized error class
    ├── ApiResponse.js      # Standardized success response class
    ├── asyncHandler.js     # Async route error wrapper
    └── cloudinary.js       # Upload & delete helpers with local cleanup
```

## Getting Started

### Prerequisites

- Node.js v18+
- MongoDB Atlas cluster or local MongoDB instance
- Cloudinary account (free tier works)

### Installation

1. Clone the repository:
   ```bash
   git clone <your-repo-url>
   cd video-platform
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Configure environment variables:
   ```bash
   cp .env.example .env
   ```
   Fill in your `MONGODB_URI`, JWT secrets, and Cloudinary credentials in `.env`.

4. Start the server:
   ```bash
   # Development (with auto-reload)
   npm run dev

   # Production
   npm start
   ```

The API runs at `http://localhost:8000` by default. Verify it with `GET /api/v1/healthcheck`.

## API Endpoints

All routes are prefixed with `/api/v1`. Routes marked **Auth** require a valid JWT via cookie or `Authorization: Bearer <token>`.

### Healthcheck (`/healthcheck`)
| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| GET | `/` | No | Check server status |

### Users (`/users`)
| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| POST | `/register` | No | Register user (`multipart/form-data`: `avatar` required, `coverImage` optional) |
| POST | `/login` | No | Login with email or username and password |
| POST | `/refresh-token` | No | Rotate access and refresh tokens |
| POST | `/logout` | Yes | Logout and clear tokens |
| POST | `/change-password` | Yes | Change current password |
| GET | `/current-user` | Yes | Get authenticated user profile |
| PATCH | `/update-account` | Yes | Update full name and email |
| PATCH | `/avatar` | Yes | Update avatar image |
| PATCH | `/cover-image` | Yes | Update cover image |
| GET | `/c/:username` | Yes | Get channel profile with subscriber metrics |
| GET | `/history` | Yes | Get authenticated user's watch history |

### Videos (`/videos`)
| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| GET | `/` | Yes | List published videos (`page`, `limit`, `query`, `sortBy`, `sortType`, `userId`) |
| POST | `/` | Yes | Publish a video (`multipart/form-data`: `videoFile`, `thumbnail`, `title`, `description`) |
| GET | `/:videoId` | Yes | Get video details by ID |
| PATCH | `/:videoId` | Yes | Update video title, description, or thumbnail (owner only) |
| DELETE | `/:videoId` | Yes | Delete video and its Cloudinary assets (owner only) |
| PATCH | `/toggle/publish/:videoId` | Yes | Toggle video publish status (owner only) |

### Comments (`/comments`)
| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| GET | `/:videoId` | Yes | Get paginated comments for a video |
| POST | `/:videoId` | Yes | Add a comment to a video |
| PATCH | `/c/:commentId` | Yes | Update a comment (owner only) |
| DELETE | `/c/:commentId` | Yes | Delete a comment (owner only) |

### Likes (`/likes`)
| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| POST | `/toggle/v/:videoId` | Yes | Toggle like on a video |
| POST | `/toggle/c/:commentId` | Yes | Toggle like on a comment |
| POST | `/toggle/t/:tweetId` | Yes | Toggle like on a tweet |
| GET | `/videos` | Yes | Get all videos liked by the current user |

### Playlists (`/playlist`)
| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| POST | `/` | Yes | Create a playlist |
| GET | `/user/:userId` | Yes | Get all playlists created by a user |
| GET | `/:playlistId` | Yes | Get playlist by ID with populated videos |
| PATCH | `/:playlistId` | Yes | Update playlist name/description (owner only) |
| DELETE | `/:playlistId` | Yes | Delete a playlist (owner only) |
| PATCH | `/add/:videoId/:playlistId` | Yes | Add a video to a playlist (owner only) |
| PATCH | `/remove/:videoId/:playlistId` | Yes | Remove a video from a playlist (owner only) |

### Subscriptions (`/subscriptions`)
| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| POST | `/c/:channelId` | Yes | Toggle subscription to a channel |
| GET | `/c/:channelId` | Yes | Get subscriber list for a channel |
| GET | `/u/:subscriberId` | Yes | Get channels a user has subscribed to |

### Tweets (`/tweets`)
| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| POST | `/` | Yes | Create a tweet |
| GET | `/user/:userId` | Yes | Get all tweets by a user |
| PATCH | `/:tweetId` | Yes | Update a tweet (owner only) |
| DELETE | `/:tweetId` | Yes | Delete a tweet (owner only) |

### Dashboard (`/dashboard`)
| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| GET | `/stats` | Yes | Get channel stats (videos, views, likes, subscribers) |
| GET | `/videos` | Yes | Get all videos uploaded by the authenticated user |

## Acknowledgements

Foundational architecture inspired by the [chai aur code backend series](https://www.youtube.com/playlist?list=PLu71SKxNbfoBGh_8p_NS-ZAh6v7HhYqHW), completed and hardened with full controller implementations, ownership enforcement, Cloudinary asset cleanup, channel analytics, and centralized error handling.
