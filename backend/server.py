from fastapi import FastAPI, HTTPException, Depends, status
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from pymongo import MongoClient, DESCENDING
from bson import ObjectId
from passlib.context import CryptContext
from datetime import datetime
from typing import Optional, List
import os
from dotenv import load_dotenv

load_dotenv()

app = FastAPI()

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# MongoDB connection
MONGO_URL = os.getenv("MONGO_URL", "mongodb://localhost:27017")
client = MongoClient(MONGO_URL)
db = client.math_game_db
users_collection = db.users
game_sessions_collection = db.game_sessions

# Password hashing
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

# Pydantic models
class UserRegister(BaseModel):
    username: str
    password: str

class UserLogin(BaseModel):
    username: str
    password: str

class GameScore(BaseModel):
    username: str
    score: int
    problems_solved: int
    difficulty_reached: int

class UserStats(BaseModel):
    username: str
    total_score: int
    highest_score: int
    games_played: int
    rank: Optional[int] = None

class LeaderboardEntry(BaseModel):
    rank: int
    username: str
    total_score: int
    highest_score: int
    games_played: int

# Helper functions
def hash_password(password: str) -> str:
    return pwd_context.hash(password)

def verify_password(plain_password: str, hashed_password: str) -> bool:
    return pwd_context.verify(plain_password, hashed_password)

@app.get("/")
def read_root():
    return {"message": "Math Game API is running!"}

@app.post("/api/auth/register")
def register(user: UserRegister):
    # Check if user already exists
    existing_user = users_collection.find_one({"username": user.username})
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Username already exists"
        )
    
    # Create new user
    hashed_password = hash_password(user.password)
    new_user = {
        "username": user.username,
        "password": hashed_password,
        "total_score": 0,
        "highest_score": 0,
        "games_played": 0,
        "created_at": datetime.utcnow()
    }
    
    result = users_collection.insert_one(new_user)
    
    return {
        "message": "User registered successfully",
        "username": user.username
    }

@app.post("/api/auth/login")
def login(user: UserLogin):
    # Find user
    db_user = users_collection.find_one({"username": user.username})
    if not db_user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid username or password"
        )
    
    # Verify password
    if not verify_password(user.password, db_user["password"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid username or password"
        )
    
    return {
        "message": "Login successful",
        "username": user.username,
        "total_score": db_user.get("total_score", 0),
        "highest_score": db_user.get("highest_score", 0),
        "games_played": db_user.get("games_played", 0)
    }

@app.get("/api/auth/me/{username}")
def get_user_info(username: str):
    user = users_collection.find_one({"username": username})
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found"
        )
    
    return {
        "username": user["username"],
        "total_score": user.get("total_score", 0),
        "highest_score": user.get("highest_score", 0),
        "games_played": user.get("games_played", 0)
    }

@app.post("/api/game/submit-score")
def submit_score(game_score: GameScore):
    # Find user
    user = users_collection.find_one({"username": game_score.username})
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found"
        )
    
    # Update user stats
    new_total_score = user.get("total_score", 0) + game_score.score
    new_highest_score = max(user.get("highest_score", 0), game_score.score)
    new_games_played = user.get("games_played", 0) + 1
    
    users_collection.update_one(
        {"username": game_score.username},
        {
            "$set": {
                "total_score": new_total_score,
                "highest_score": new_highest_score,
                "games_played": new_games_played
            }
        }
    )
    
    # Save game session
    game_session = {
        "username": game_score.username,
        "score": game_score.score,
        "problems_solved": game_score.problems_solved,
        "difficulty_reached": game_score.difficulty_reached,
        "timestamp": datetime.utcnow()
    }
    game_sessions_collection.insert_one(game_session)
    
    return {
        "message": "Score submitted successfully",
        "total_score": new_total_score,
        "highest_score": new_highest_score,
        "games_played": new_games_played
    }

@app.get("/api/leaderboard")
def get_leaderboard():
    # Get all users sorted by total_score
    users = list(users_collection.find().sort("total_score", DESCENDING).limit(100))
    
    leaderboard = []
    for idx, user in enumerate(users, 1):
        leaderboard.append({
            "rank": idx,
            "username": user["username"],
            "total_score": user.get("total_score", 0),
            "highest_score": user.get("highest_score", 0),
            "games_played": user.get("games_played", 0)
        })
    
    return {"leaderboard": leaderboard}

@app.get("/api/user/stats/{username}")
def get_user_stats(username: str):
    # Get user
    user = users_collection.find_one({"username": username})
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found"
        )
    
    # Calculate rank
    users_above = users_collection.count_documents({
        "total_score": {"$gt": user.get("total_score", 0)}
    })
    rank = users_above + 1
    
    # Get recent games
    recent_games = list(game_sessions_collection.find(
        {"username": username}
    ).sort("timestamp", DESCENDING).limit(10))
    
    games_list = []
    for game in recent_games:
        games_list.append({
            "score": game["score"],
            "problems_solved": game["problems_solved"],
            "difficulty_reached": game["difficulty_reached"],
            "timestamp": game["timestamp"].isoformat()
        })
    
    return {
        "username": user["username"],
        "total_score": user.get("total_score", 0),
        "highest_score": user.get("highest_score", 0),
        "games_played": user.get("games_played", 0),
        "rank": rank,
        "recent_games": games_list
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8001)