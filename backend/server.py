from fastapi import FastAPI, HTTPException, Depends, status
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from pymongo import MongoClient, DESCENDING
from bson import ObjectId
from passlib.context import CryptContext
from datetime import datetime, timedelta
from typing import Optional, List, Dict
import os
from dotenv import load_dotenv
import socketio
import asyncio
import random
from cachetools import TTLCache
import uuid
import time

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

# Socket.IO setup
sio = socketio.AsyncServer(
    async_mode='asgi',
    cors_allowed_origins='*',
    logger=True,
    engineio_logger=True
)
socket_app = socketio.ASGIApp(sio, app)

# MongoDB connection
MONGO_URL = os.getenv("MONGO_URL", "mongodb://localhost:27017")
client = MongoClient(MONGO_URL)
db = client.math_game_db
users_collection = db.users
game_sessions_collection = db.game_sessions
problems_collection = db.problems
analytics_collection = db.analytics
goals_collection = db.goals
lessons_collection = db.lessons
lesson_progress_collection = db.lesson_progress
daily_challenges_collection = db.daily_challenges
daily_attempts_collection = db.daily_attempts
user_badges_collection = db.user_badges

# In-memory cache for active games
active_games = TTLCache(maxsize=1000, ttl=600)  # 10 min TTL
waiting_players = {}  # Players waiting for match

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

class Problem(BaseModel):
    question: str
    answer: str
    problem_type: str
    difficulty: int
    hints: List[str]
    explanation: str

class AnalyticsEntry(BaseModel):
    username: str
    problem_type: str
    difficulty: int
    correct: bool
    time_taken: float

class Goal(BaseModel):
    username: str
    period: str  # daily, weekly, monthly, quarterly, half_yearly, yearly
    target_problems: int
    target_score: int
    target_time_minutes: int  # in minutes
    start_date: str
    end_date: str

class GoalProgress(BaseModel):
    username: str
    goal_id: str
    problems_solved: int
    score_achieved: int
    time_spent_minutes: float

class LessonProgress(BaseModel):
    username: str
    lesson_id: str
    completed: bool
    score: Optional[int] = 0

class DailyChallengeAttempt(BaseModel):
    username: str
    challenge_id: str
    problem_index: int
    answer: str

class DailyChallengeComplete(BaseModel):
    username: str
    challenge_id: str

# Helper functions
def hash_password(password: str) -> str:
    return pwd_context.hash(password)

def verify_password(plain_password: str, hashed_password: str) -> bool:
    return pwd_context.verify(plain_password, hashed_password)

def generate_dynamic_problem(difficulty: int = 1):
    """Generate a dynamic problem when curated problems are not available"""
    problem_types = ['arithmetic', 'fractions', 'percentages', 'algebra']
    problem_type = random.choice(problem_types)
    
    if problem_type == 'arithmetic':
        operations = ['+', '-', '*', '/']
        operation = random.choice(operations)
        max_num = 10 + difficulty * 10
        
        num1 = random.randint(1, max_num)
        num2 = random.randint(1, max_num)
        
        if operation == '/':
            num1 = num2 * random.randint(1, 10)
        
        if operation == '+':
            answer = num1 + num2
        elif operation == '-':
            answer = num1 - num2
        elif operation == '*':
            answer = num1 * num2
        else:
            answer = num1 / num2
        
        return {
            'question': f'{num1} {operation} {num2}',
            'answer': str(answer),
            'problem_type': 'arithmetic',
            'difficulty': difficulty,
            'hints': [
                f'Think about {operation} operation',
                f'The answer is around {int(answer * 0.8)} to {int(answer * 1.2)}',
                f'Exact answer: {answer}'
            ],
            'explanation': f'{num1} {operation} {num2} = {answer}'
        }
    
    elif problem_type == 'percentages':
        num = random.randint(10, 100) + difficulty * 20
        percent = random.choice([10, 20, 25, 50, 75])
        answer = num * percent / 100
        
        return {
            'question': f'What is {percent}% of {num}?',
            'answer': str(answer),
            'problem_type': 'percentages',
            'difficulty': difficulty,
            'hints': [
                f'Convert {percent}% to decimal',
                f'Multiply {num} by {percent/100}',
                f'Answer: {answer}'
            ],
            'explanation': f'{percent}% of {num} = {num} × {percent/100} = {answer}'
        }
    
    elif problem_type == 'algebra':
        x = random.randint(1, 20)
        coefficient = random.randint(2, 5)
        constant = random.randint(1, 20)
        result = coefficient * x + constant
        
        return {
            'question': f'If {coefficient}x + {constant} = {result}, what is x?',
            'answer': str(x),
            'problem_type': 'algebra',
            'difficulty': difficulty,
            'hints': [
                f'Subtract {constant} from both sides',
                f'Divide by {coefficient}',
                f'x = {x}'
            ],
            'explanation': f'{coefficient}x + {constant} = {result}, so {coefficient}x = {result - constant}, x = {x}'
        }
    
    else:  # fractions
        num1 = random.randint(1, 10)
        num2 = random.randint(1, 10)
        denom = random.randint(2, 10)
        operation = random.choice(['+', '-'])
        
        if operation == '+':
            answer = (num1 + num2) / denom
        else:
            answer = (num1 - num2) / denom
        
        return {
            'question': f'({num1} {operation} {num2}) / {denom}',
            'answer': str(round(answer, 2)),
            'problem_type': 'fractions',
            'difficulty': difficulty,
            'hints': [
                f'First solve the numerator: {num1} {operation} {num2}',
                f'Then divide by {denom}',
                f'Answer: {round(answer, 2)}'
            ],
            'explanation': f'({num1} {operation} {num2}) / {denom} = {round(answer, 2)}'
        }

# Initialize curated problems
def init_curated_problems():
    """Initialize curated problems in database"""
    if problems_collection.count_documents({}) == 0:
        curated_problems = [
            {
                'question': '15 + 27',
                'answer': '42',
                'problem_type': 'arithmetic',
                'difficulty': 1,
                'hints': [
                    'Add the ones place: 5 + 7 = 12',
                    'Add the tens place: 1 + 2 + 1 (carry) = 4',
                    'Answer: 42'
                ],
                'explanation': '15 + 27 = 42'
            },
            {
                'question': 'What is 25% of 80?',
                'answer': '20',
                'problem_type': 'percentages',
                'difficulty': 2,
                'hints': [
                    '25% is the same as 1/4',
                    'Divide 80 by 4',
                    'Answer: 20'
                ],
                'explanation': '25% of 80 = 80 × 0.25 = 20'
            },
            {
                'question': 'If 3x + 5 = 20, what is x?',
                'answer': '5',
                'problem_type': 'algebra',
                'difficulty': 3,
                'hints': [
                    'Subtract 5 from both sides: 3x = 15',
                    'Divide both sides by 3',
                    'x = 5'
                ],
                'explanation': '3x + 5 = 20, so 3x = 15, x = 5'
            }
        ]
        problems_collection.insert_many(curated_problems)

# Initialize lessons
def init_lessons():
    """Initialize Math School lessons in database"""
    if lessons_collection.count_documents({}) == 0:
        lessons = [
            # ARITHMETIC BASICS
            {
                'category': 'arithmetic',
                'title': 'Addition Basics',
                'order': 1,
                'duration': '10 min',
                'difficulty': 'beginner',
                'description': 'Learn the fundamentals of adding numbers',
                'content': '''# Addition Basics

## What is Addition?
Addition is combining two or more numbers to find their total or sum. It's one of the four basic arithmetic operations.

## The Plus Sign (+)
When you see the + sign, it means "add" or "combine".

## Example 1: Simple Addition
5 + 3 = 8

This means: Start with 5, add 3 more, you get 8 total.

## Example 2: Adding Larger Numbers
23 + 45 = 68

**Step by step:**
1. Add the ones place: 3 + 5 = 8
2. Add the tens place: 2 + 4 = 6
3. Combine: 68

## Tips for Addition:
• Start from the right (ones place)
• Carry over when sum > 9
• Check your answer by adding backwards

## Quick Tricks:
• Adding 10: Just increase the tens digit by 1
  Example: 47 + 10 = 57
• Adding 9: Add 10, then subtract 1
  Example: 35 + 9 = (35 + 10) - 1 = 44''',
                'practice_problems': [
                    {'question': '12 + 8', 'answer': '20', 'hint': 'Add 2 + 8 = 10, carry the 1'},
                    {'question': '35 + 27', 'answer': '62', 'hint': '5 + 7 = 12 (write 2, carry 1), then 3 + 2 + 1 = 6'},
                    {'question': '100 + 45', 'answer': '145', 'hint': 'When adding to 100, just append the number'},
                ]
            },
            {
                'category': 'arithmetic',
                'title': 'Subtraction Fundamentals',
                'order': 2,
                'duration': '10 min',
                'difficulty': 'beginner',
                'description': 'Master the art of subtracting numbers',
                'content': '''# Subtraction Fundamentals

## What is Subtraction?
Subtraction is taking away one number from another to find the difference.

## The Minus Sign (-)
The - sign means "subtract" or "take away".

## Example 1: Simple Subtraction
9 - 4 = 5

This means: Start with 9, take away 4, you have 5 left.

## Example 2: Subtraction with Borrowing
52 - 27 = 25

**Step by step:**
1. Ones place: 2 < 7, so borrow from tens
2. 12 - 7 = 5
3. Tens place: 4 - 2 = 2
4. Answer: 25

## Tips for Subtraction:
• Always subtract smaller from larger in each place
• Borrow when needed (regroup)
• Check by adding back

## Quick Tricks:
• Subtracting 10: Decrease tens digit by 1
  Example: 47 - 10 = 37
• Subtracting 9: Subtract 10, then add 1
  Example: 35 - 9 = (35 - 10) + 1 = 26''',
                'practice_problems': [
                    {'question': '20 - 8', 'answer': '12', 'hint': 'Borrow from the tens place'},
                    {'question': '65 - 27', 'answer': '38', 'hint': 'Borrow for ones: 15 - 7 = 8, then 5 - 2 = 3'},
                    {'question': '100 - 45', 'answer': '55', 'hint': 'Borrow from hundreds place'},
                ]
            },
            {
                'category': 'arithmetic',
                'title': 'Multiplication Made Easy',
                'order': 3,
                'duration': '15 min',
                'difficulty': 'beginner',
                'description': 'Understand multiplication as repeated addition',
                'content': '''# Multiplication Made Easy

## What is Multiplication?
Multiplication is repeated addition. It's a faster way to add the same number multiple times.

## The Times Sign (× or *)
5 × 3 means "5 added to itself 3 times"
5 + 5 + 5 = 15

## Multiplication Table Tips:
• Any number × 0 = 0
• Any number × 1 = that number
• Any number × 10 = add a zero

## Example: 6 × 4
Method 1: Add 6 four times
6 + 6 + 6 + 6 = 24

Method 2: Use multiplication table
6 × 4 = 24

## Multiplying Larger Numbers:
23 × 4 = 92

**Step by step:**
1. 3 × 4 = 12 (write 2, carry 1)
2. 2 × 4 = 8, plus carried 1 = 9
3. Answer: 92

## Quick Tricks:
• × 2: Double the number
• × 5: Half, then × 10
• × 9: × 10, then subtract original number''',
                'practice_problems': [
                    {'question': '7 × 8', 'answer': '56', 'hint': 'This is a memorized multiplication fact'},
                    {'question': '12 × 5', 'answer': '60', 'hint': '12 × 5 = (12 ÷ 2) × 10 = 6 × 10'},
                    {'question': '25 × 4', 'answer': '100', 'hint': '25 × 4 is a quarter of 100'},
                ]
            },
            {
                'category': 'arithmetic',
                'title': 'Division Basics',
                'order': 4,
                'duration': '15 min',
                'difficulty': 'beginner',
                'description': 'Learn to divide numbers into equal parts',
                'content': '''# Division Basics

## What is Division?
Division is splitting a number into equal groups or finding how many times one number fits into another.

## The Division Sign (÷ or /)
12 ÷ 3 means "split 12 into 3 equal groups"
Answer: 4 in each group

## Example 1: Simple Division
20 ÷ 5 = 4

This means: How many 5s fit into 20?
Answer: Four 5s (5 + 5 + 5 + 5 = 20)

## Example 2: Division with Remainder
17 ÷ 5 = 3 remainder 2

Why? 5 × 3 = 15, and 17 - 15 = 2 left over

## Long Division Steps:
1. Divide
2. Multiply
3. Subtract
4. Bring down
5. Repeat

## Tips for Division:
• Division is the opposite of multiplication
• Check: quotient × divisor + remainder = dividend
• Practice multiplication tables

## Quick Tricks:
• ÷ 10: Move decimal one place left
• ÷ 2: Find half
• ÷ 5: Divide by 10, then double''',
                'practice_problems': [
                    {'question': '48 ÷ 6', 'answer': '8', 'hint': 'Think: 6 × ? = 48'},
                    {'question': '100 ÷ 4', 'answer': '25', 'hint': '100 ÷ 2 = 50, then 50 ÷ 2 = 25'},
                    {'question': '75 ÷ 5', 'answer': '15', 'hint': 'First ÷ 10 to get 7.5, then double'},
                ]
            },
            # FRACTIONS
            {
                'category': 'fractions',
                'title': 'Introduction to Fractions',
                'order': 1,
                'duration': '12 min',
                'difficulty': 'intermediate',
                'description': 'Understand what fractions represent',
                'content': '''# Introduction to Fractions

## What is a Fraction?
A fraction represents a part of a whole. It shows how many parts you have out of a total.

## Parts of a Fraction:
**Numerator** (top number): Parts you have
**Denominator** (bottom number): Total equal parts

Example: 3/4 means 3 parts out of 4 total parts

## Types of Fractions:
• **Proper:** Numerator < Denominator (1/2, 3/4)
• **Improper:** Numerator ≥ Denominator (5/4, 7/3)
• **Mixed:** Whole number + Fraction (2 1/2)

## Visualizing Fractions:
1/2 = Half a pizza
1/4 = Quarter of a pizza
3/4 = Three quarters of a pizza

## Equivalent Fractions:
Different fractions can represent the same amount:
1/2 = 2/4 = 3/6 = 4/8

To find equivalent fractions:
• Multiply numerator and denominator by same number
• Divide numerator and denominator by same number

## Simplifying Fractions:
Divide top and bottom by their GCD (Greatest Common Divisor)

Example: 6/8 = 3/4 (divided both by 2)''',
                'practice_problems': [
                    {'question': 'Simplify: 8/12', 'answer': '2/3', 'hint': 'Divide both by 4'},
                    {'question': '1/2 + 1/4', 'answer': '3/4', 'hint': 'Convert 1/2 to 2/4, then add'},
                    {'question': 'What is 3/4 as a decimal?', 'answer': '0.75', 'hint': '3 ÷ 4 = 0.75'},
                ]
            },
            # PERCENTAGES
            {
                'category': 'percentages',
                'title': 'Understanding Percentages',
                'order': 1,
                'duration': '12 min',
                'difficulty': 'intermediate',
                'description': 'Master the concept of percentages',
                'content': '''# Understanding Percentages

## What is a Percentage?
A percentage is a fraction out of 100. The % symbol means "per hundred".

50% = 50/100 = 1/2 = 0.5

## Converting Between Forms:

**Fraction to Percentage:**
Multiply by 100
Example: 1/4 = (1 ÷ 4) × 100 = 25%

**Decimal to Percentage:**
Multiply by 100
Example: 0.75 = 75%

**Percentage to Decimal:**
Divide by 100
Example: 60% = 0.60 = 0.6

## Finding Percentages:
To find X% of Y:
1. Convert % to decimal
2. Multiply by the number

Example: 25% of 80
= 0.25 × 80 = 20

## Common Percentages:
• 100% = The whole thing
• 50% = Half
• 25% = Quarter
• 10% = One tenth
• 1% = One hundredth

## Real-Life Examples:
• Sales: "30% off"
• Taxes: "7% sales tax"
• Tips: "15% tip"
• Interest: "5% annual interest"

## Quick Tricks:
• 10%: Move decimal one place left
• 5%: Find 10%, then divide by 2
• 1%: Move decimal two places left''',
                'practice_problems': [
                    {'question': 'What is 20% of 150?', 'answer': '30', 'hint': '0.20 × 150'},
                    {'question': 'Convert 3/5 to percentage', 'answer': '60', 'hint': '(3 ÷ 5) × 100'},
                    {'question': '75% of what number is 60?', 'answer': '80', 'hint': '60 ÷ 0.75'},
                ]
            },
            # ALGEBRA
            {
                'category': 'algebra',
                'title': 'Introduction to Variables',
                'order': 1,
                'duration': '15 min',
                'difficulty': 'intermediate',
                'description': 'Learn what variables are and how to use them',
                'content': '''# Introduction to Variables

## What is a Variable?
A variable is a symbol (usually a letter) that represents an unknown number.

Common variables: x, y, z, a, b, n

## Why Use Variables?
Variables let us:
• Write general formulas
• Solve for unknown values
• Express relationships between numbers

## Example:
"I have some apples, then I get 5 more, now I have 12"
Let x = original apples
x + 5 = 12

## Like Terms:
Terms with the same variable are "like terms"
• 3x and 5x are like terms
• 2x and 3y are NOT like terms

You can only combine like terms:
3x + 5x = 8x ✓
3x + 5y = 3x + 5y (cannot simplify) ✓

## Expressions vs Equations:
**Expression:** 3x + 5 (no equals sign)
**Equation:** 3x + 5 = 20 (has equals sign)

## Basic Operations with Variables:
• Addition: x + 3
• Subtraction: x - 7
• Multiplication: 4x or 4 × x
• Division: x/5 or x ÷ 5

## Order of Operations (PEMDAS):
1. Parentheses
2. Exponents
3. Multiplication & Division (left to right)
4. Addition & Subtraction (left to right)''',
                'practice_problems': [
                    {'question': 'Simplify: 4x + 3x', 'answer': '7x', 'hint': 'Add the coefficients'},
                    {'question': 'If x = 5, what is 3x + 2?', 'answer': '17', 'hint': '3(5) + 2'},
                    {'question': 'Simplify: 2x + 5 + 3x - 2', 'answer': '5x+3', 'hint': 'Combine like terms'},
                ]
            },
            {
                'category': 'algebra',
                'title': 'Solving Simple Equations',
                'order': 2,
                'duration': '15 min',
                'difficulty': 'intermediate',
                'description': 'Learn to solve for unknown variables',
                'content': '''# Solving Simple Equations

## The Golden Rule:
Whatever you do to one side of an equation, you MUST do to the other side!

## One-Step Equations:

**Example 1: Addition**
x + 7 = 12
Subtract 7 from both sides:
x = 12 - 7
x = 5

**Example 2: Subtraction**
x - 4 = 10
Add 4 to both sides:
x = 10 + 4
x = 14

**Example 3: Multiplication**
3x = 15
Divide both sides by 3:
x = 15 ÷ 3
x = 5

**Example 4: Division**
x/4 = 5
Multiply both sides by 4:
x = 5 × 4
x = 20

## Two-Step Equations:

**Example: 2x + 3 = 11**
Step 1: Subtract 3 from both sides
2x = 11 - 3
2x = 8

Step 2: Divide both sides by 2
x = 8 ÷ 2
x = 4

## Strategy:
1. Simplify both sides if needed
2. Undo addition/subtraction first
3. Undo multiplication/division second
4. Check your answer!

## Checking Your Answer:
Substitute your answer back into the original equation.

Example: If x = 4 in 2x + 3 = 11
2(4) + 3 = 8 + 3 = 11 ✓''',
                'practice_problems': [
                    {'question': 'Solve: x + 8 = 15', 'answer': '7', 'hint': 'Subtract 8 from both sides'},
                    {'question': 'Solve: 5x = 35', 'answer': '7', 'hint': 'Divide both sides by 5'},
                    {'question': 'Solve: 3x + 4 = 19', 'answer': '5', 'hint': 'First subtract 4, then divide by 3'},
                ]
            },
        ]
        lessons_collection.insert_many(lessons)

# Initialize on startup
init_curated_problems()
init_lessons()

# REST API Endpoints
@app.get("/")
def read_root():
    return {"message": "Math Game API with Multiplayer is running!"}

@app.post("/api/auth/register")
def register(user: UserRegister):
    existing_user = users_collection.find_one({"username": user.username})
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Username already exists"
        )
    
    hashed_password = hash_password(user.password)
    new_user = {
        "username": user.username,
        "password": hashed_password,
        "total_score": 0,
        "highest_score": 0,
        "games_played": 0,
        "created_at": datetime.utcnow()
    }
    
    users_collection.insert_one(new_user)
    return {"message": "User registered successfully", "username": user.username}

@app.post("/api/auth/login")
def login(user: UserLogin):
    db_user = users_collection.find_one({"username": user.username})
    if not db_user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid username or password"
        )
    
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
    user = users_collection.find_one({"username": game_score.username})
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found"
        )
    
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
    user = users_collection.find_one({"username": username})
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found"
        )
    
    users_above = users_collection.count_documents({
        "total_score": {"$gt": user.get("total_score", 0)}
    })
    rank = users_above + 1
    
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

@app.get("/api/analytics/{username}")
def get_analytics(username: str):
    """Get detailed analytics for a user"""
    user = users_collection.find_one({"username": username})
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found"
        )
    
    # Get analytics data
    analytics_data = list(analytics_collection.find({"username": username}))
    
    # Performance by topic
    topic_stats = {}
    for entry in analytics_data:
        topic = entry['problem_type']
        if topic not in topic_stats:
            topic_stats[topic] = {'correct': 0, 'total': 0, 'avg_time': []}
        
        topic_stats[topic]['total'] += 1
        if entry['correct']:
            topic_stats[topic]['correct'] += 1
        topic_stats[topic]['avg_time'].append(entry['time_taken'])
    
    # Calculate percentages and averages
    topic_performance = {}
    for topic, stats in topic_stats.items():
        accuracy = (stats['correct'] / stats['total'] * 100) if stats['total'] > 0 else 0
        avg_time = sum(stats['avg_time']) / len(stats['avg_time']) if stats['avg_time'] else 0
        topic_performance[topic] = {
            'accuracy': round(accuracy, 1),
            'total_attempted': stats['total'],
            'correct': stats['correct'],
            'avg_time': round(avg_time, 2)
        }
    
    # Performance by difficulty
    difficulty_stats = {}
    for entry in analytics_data:
        diff = entry['difficulty']
        if diff not in difficulty_stats:
            difficulty_stats[diff] = {'correct': 0, 'total': 0}
        
        difficulty_stats[diff]['total'] += 1
        if entry['correct']:
            difficulty_stats[diff]['correct'] += 1
    
    difficulty_performance = {}
    for diff, stats in difficulty_stats.items():
        accuracy = (stats['correct'] / stats['total'] * 100) if stats['total'] > 0 else 0
        difficulty_performance[f'level_{diff}'] = {
            'accuracy': round(accuracy, 1),
            'total_attempted': stats['total'],
            'correct': stats['correct']
        }
    
    # Overall stats
    total_problems = len(analytics_data)
    total_correct = sum(1 for e in analytics_data if e['correct'])
    overall_accuracy = (total_correct / total_problems * 100) if total_problems > 0 else 0
    
    all_times = [e['time_taken'] for e in analytics_data]
    avg_time_overall = sum(all_times) / len(all_times) if all_times else 0
    
    # Find weakest areas
    weakest_topics = sorted(
        topic_performance.items(),
        key=lambda x: x[1]['accuracy']
    )[:3] if topic_performance else []
    
    return {
        "overall": {
            "total_problems": total_problems,
            "correct": total_correct,
            "accuracy": round(overall_accuracy, 1),
            "avg_time": round(avg_time_overall, 2)
        },
        "by_topic": topic_performance,
        "by_difficulty": difficulty_performance,
        "weakest_areas": [{'topic': t[0], 'accuracy': t[1]['accuracy']} for t in weakest_topics]
    }

@app.post("/api/analytics/track")
def track_analytics(entry: AnalyticsEntry):
    """Track user performance on a problem"""
    analytics_entry = {
        "username": entry.username,
        "problem_type": entry.problem_type,
        "difficulty": entry.difficulty,
        "correct": entry.correct,
        "time_taken": entry.time_taken,
        "timestamp": datetime.utcnow()
    }
    analytics_collection.insert_one(analytics_entry)
    return {"message": "Analytics tracked successfully"}

@app.get("/api/problems/get")
def get_problem(difficulty: int = 1, problem_type: Optional[str] = None):
    """Get a problem (curated or dynamic)"""
    # Try to get curated problem first
    query = {"difficulty": difficulty}
    if problem_type:
        query["problem_type"] = problem_type
    
    curated = list(problems_collection.find(query))
    
    if curated:
        problem = random.choice(curated)
        return {
            "id": str(problem["_id"]),
            "question": problem["question"],
            "answer": problem["answer"],
            "problem_type": problem["problem_type"],
            "difficulty": problem["difficulty"],
            "hints": problem["hints"],
            "explanation": problem["explanation"]
        }
    else:
        # Generate dynamic problem
        problem = generate_dynamic_problem(difficulty)
        return problem

# Goals API Endpoints
@app.post("/api/goals/create")
def create_goal(goal: Goal):
    """Create a new goal for a user"""
    user = users_collection.find_one({"username": goal.username})
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found"
        )
    
    # Calculate end date based on period
    from datetime import datetime, timedelta
    start_date = datetime.fromisoformat(goal.start_date)
    
    period_days = {
        "daily": 1,
        "weekly": 7,
        "monthly": 30,
        "quarterly": 90,
        "half_yearly": 180,
        "yearly": 365
    }
    
    days = period_days.get(goal.period, 7)
    end_date = start_date + timedelta(days=days)
    
    new_goal = {
        "username": goal.username,
        "period": goal.period,
        "target_problems": goal.target_problems,
        "target_score": goal.target_score,
        "target_time_minutes": goal.target_time_minutes,
        "start_date": start_date,
        "end_date": end_date,
        "current_problems": 0,
        "current_score": 0,
        "current_time_minutes": 0.0,
        "status": "active",  # active, completed, failed
        "created_at": datetime.utcnow()
    }
    
    result = goals_collection.insert_one(new_goal)
    return {
        "message": "Goal created successfully",
        "goal_id": str(result.inserted_id)
    }

@app.get("/api/goals/{username}")
def get_user_goals(username: str):
    """Get all goals for a user"""
    user = users_collection.find_one({"username": username})
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found"
        )
    
    # Get active and recent goals
    goals = list(goals_collection.find({"username": username}).sort("created_at", DESCENDING))
    
    goals_list = []
    for goal in goals:
        # Calculate progress percentages
        problems_progress = (goal.get("current_problems", 0) / goal["target_problems"] * 100) if goal["target_problems"] > 0 else 0
        score_progress = (goal.get("current_score", 0) / goal["target_score"] * 100) if goal["target_score"] > 0 else 0
        time_progress = (goal.get("current_time_minutes", 0) / goal["target_time_minutes"] * 100) if goal["target_time_minutes"] > 0 else 0
        
        # Check if goal is completed or expired
        now = datetime.utcnow()
        end_date = goal["end_date"]
        
        if problems_progress >= 100 and score_progress >= 100 and time_progress >= 100:
            status = "completed"
        elif now > end_date:
            status = "expired"
        else:
            status = "active"
        
        goals_list.append({
            "id": str(goal["_id"]),
            "period": goal["period"],
            "target_problems": goal["target_problems"],
            "target_score": goal["target_score"],
            "target_time_minutes": goal["target_time_minutes"],
            "current_problems": goal.get("current_problems", 0),
            "current_score": goal.get("current_score", 0),
            "current_time_minutes": goal.get("current_time_minutes", 0),
            "problems_progress": round(problems_progress, 1),
            "score_progress": round(score_progress, 1),
            "time_progress": round(time_progress, 1),
            "status": status,
            "start_date": goal["start_date"].isoformat(),
            "end_date": goal["end_date"].isoformat()
        })
    
    return {"goals": goals_list}

@app.post("/api/goals/update-progress")
def update_goal_progress(progress: GoalProgress):
    """Update progress for a goal"""
    from bson import ObjectId
    
    try:
        goal = goals_collection.find_one({"_id": ObjectId(progress.goal_id)})
    except:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid goal ID"
        )
    
    if not goal:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Goal not found"
        )
    
    # Update goal progress
    goals_collection.update_one(
        {"_id": ObjectId(progress.goal_id)},
        {
            "$inc": {
                "current_problems": progress.problems_solved,
                "current_score": progress.score_achieved,
                "current_time_minutes": progress.time_spent_minutes
            }
        }
    )
    
    return {"message": "Goal progress updated"}

@app.delete("/api/goals/{goal_id}")
def delete_goal(goal_id: str):
    """Delete a goal"""
    from bson import ObjectId
    
    try:
        result = goals_collection.delete_one({"_id": ObjectId(goal_id)})
    except:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid goal ID"
        )
    
    if result.deleted_count == 0:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Goal not found"
        )
    
    return {"message": "Goal deleted successfully"}

# Math School Lessons API Endpoints
@app.get("/api/lessons")
def get_all_lessons():
    """Get all lessons grouped by category"""
    lessons = list(lessons_collection.find().sort("order", 1))
    
    # Group by category
    by_category = {}
    for lesson in lessons:
        category = lesson['category']
        if category not in by_category:
            by_category[category] = []
        
        by_category[category].append({
            'id': str(lesson['_id']),
            'title': lesson['title'],
            'order': lesson['order'],
            'duration': lesson['duration'],
            'difficulty': lesson['difficulty'],
            'description': lesson['description']
        })
    
    return {"lessons": by_category}

@app.get("/api/lessons/{lesson_id}")
def get_lesson(lesson_id: str):
    """Get detailed lesson content"""
    from bson import ObjectId
    
    try:
        lesson = lessons_collection.find_one({"_id": ObjectId(lesson_id)})
    except:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid lesson ID"
        )
    
    if not lesson:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Lesson not found"
        )
    
    return {
        'id': str(lesson['_id']),
        'category': lesson['category'],
        'title': lesson['title'],
        'duration': lesson['duration'],
        'difficulty': lesson['difficulty'],
        'description': lesson['description'],
        'content': lesson['content'],
        'practice_problems': lesson['practice_problems']
    }

@app.get("/api/lessons/progress/{username}")
def get_lesson_progress(username: str):
    """Get user's lesson progress"""
    user = users_collection.find_one({"username": username})
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found"
        )
    
    progress = list(lesson_progress_collection.find({"username": username}))
    
    progress_dict = {}
    for p in progress:
        progress_dict[str(p['lesson_id'])] = {
            'completed': p['completed'],
            'score': p.get('score', 0)
        }
    
    return {"progress": progress_dict}

@app.post("/api/lessons/progress")
def update_lesson_progress(progress: LessonProgress):
    """Update lesson completion progress"""
    from bson import ObjectId
    
    # Check if progress already exists
    existing = lesson_progress_collection.find_one({
        "username": progress.username,
        "lesson_id": progress.lesson_id
    })
    
    if existing:
        lesson_progress_collection.update_one(
            {"username": progress.username, "lesson_id": progress.lesson_id},
            {"$set": {
                "completed": progress.completed,
                "score": progress.score,
                "updated_at": datetime.utcnow()
            }}
        )
    else:
        lesson_progress_collection.insert_one({
            "username": progress.username,
            "lesson_id": progress.lesson_id,
            "completed": progress.completed,
            "score": progress.score,
            "created_at": datetime.utcnow()
        })
    
    return {"message": "Progress updated successfully"}

# Daily Challenge Helper Functions
def get_today_date_string():
    """Get today's date as YYYY-MM-DD string"""
    return datetime.utcnow().strftime("%Y-%m-%d")

def generate_daily_challenge():
    """Generate a new daily challenge with 10 problems (3 easy, 4 medium, 3 hard)"""
    today = get_today_date_string()
    
    # Check if challenge already exists for today
    existing = daily_challenges_collection.find_one({"date": today})
    if existing:
        return existing
    
    # Generate problems: 3 easy, 4 medium, 3 hard
    problems = []
    
    # 3 Easy problems (difficulty 1-2)
    for _ in range(3):
        difficulty = random.choice([1, 2])
        problem = generate_dynamic_problem(difficulty)
        problems.append(problem)
    
    # 4 Medium problems (difficulty 3-4)
    for _ in range(4):
        difficulty = random.choice([3, 4])
        problem = generate_dynamic_problem(difficulty)
        problems.append(problem)
    
    # 3 Hard problems (difficulty 5)
    for _ in range(3):
        problem = generate_dynamic_problem(5)
        problems.append(problem)
    
    # Create challenge document
    challenge = {
        "date": today,
        "problems": problems,
        "created_at": datetime.utcnow()
    }
    
    result = daily_challenges_collection.insert_one(challenge)
    challenge['_id'] = result.inserted_id
    
    return challenge

def get_user_streak(username: str):
    """Calculate user's current streak of consecutive daily challenges"""
    # Get all user's attempts, sorted by date descending
    attempts = list(daily_attempts_collection.find(
        {"username": username, "completed": True}
    ).sort("date", DESCENDING))
    
    if not attempts:
        return 0
    
    streak = 0
    today = datetime.utcnow().date()
    expected_date = today
    
    # Check if user completed today's challenge
    most_recent = datetime.strptime(attempts[0]['date'], "%Y-%m-%d").date()
    
    # If most recent is not today or yesterday, streak is broken
    if most_recent < today - timedelta(days=1):
        return 0
    
    # Count consecutive days
    for attempt in attempts:
        attempt_date = datetime.strptime(attempt['date'], "%Y-%m-%d").date()
        
        if attempt_date == expected_date:
            streak += 1
            expected_date = expected_date - timedelta(days=1)
        elif attempt_date < expected_date:
            # Gap found, stop counting
            break
    
    return streak

def check_and_award_badges(username: str, streak: int):
    """Check streak and award badges if milestones reached"""
    badges_awarded = []
    badge_milestones = {
        7: {"name": "Week Warrior", "icon": "🔥", "description": "Completed 7-day streak"},
        30: {"name": "Monthly Master", "icon": "⚡", "description": "Completed 30-day streak"},
        100: {"name": "Century Champion", "icon": "💎", "description": "Completed 100-day streak"}
    }
    
    for milestone, badge_info in badge_milestones.items():
        if streak >= milestone:
            # Check if user already has this badge
            existing = user_badges_collection.find_one({
                "username": username,
                "badge_name": badge_info['name']
            })
            
            if not existing:
                user_badges_collection.insert_one({
                    "username": username,
                    "badge_name": badge_info['name'],
                    "badge_icon": badge_info['icon'],
                    "badge_description": badge_info['description'],
                    "earned_at": datetime.utcnow(),
                    "milestone": milestone
                })
                badges_awarded.append(badge_info)
    
    return badges_awarded

# Daily Challenge API Endpoints
@app.get("/api/daily-challenge/today")
def get_today_challenge():
    """Get today's daily challenge"""
    challenge = generate_daily_challenge()
    
    # Remove _id and answers from response
    problems_without_answers = []
    for problem in challenge['problems']:
        problems_without_answers.append({
            'question': problem['question'],
            'problem_type': problem['problem_type'],
            'difficulty': problem['difficulty'],
            'hints': problem['hints']
        })
    
    return {
        "challenge_id": str(challenge['_id']),
        "date": challenge['date'],
        "problems": problems_without_answers,
        "total_problems": len(problems_without_answers)
    }

@app.get("/api/daily-challenge/status/{username}")
def get_user_daily_status(username: str):
    """Get user's daily challenge status (completed, streak, badges)"""
    today = get_today_date_string()
    
    # Check if user completed today's challenge
    today_attempt = daily_attempts_collection.find_one({
        "username": username,
        "date": today
    })
    
    completed_today = today_attempt is not None and today_attempt.get('completed', False)
    
    # Get user's streak
    streak = get_user_streak(username)
    
    # Get user's badges
    badges = list(user_badges_collection.find(
        {"username": username}
    ).sort("milestone", DESCENDING))
    
    badges_list = []
    for badge in badges:
        badges_list.append({
            "name": badge['badge_name'],
            "icon": badge['badge_icon'],
            "description": badge['badge_description'],
            "earned_at": badge['earned_at'].isoformat() if badge.get('earned_at') else None
        })
    
    # Get today's score if completed
    today_score = today_attempt.get('score', 0) if today_attempt else 0
    
    return {
        "completed_today": completed_today,
        "streak": streak,
        "today_score": today_score,
        "badges": badges_list,
        "next_challenge_in": get_time_until_next_challenge()
    }

def get_time_until_next_challenge():
    """Calculate time until next daily challenge (midnight UTC)"""
    now = datetime.utcnow()
    tomorrow = (now + timedelta(days=1)).replace(hour=0, minute=0, second=0, microsecond=0)
    delta = tomorrow - now
    
    hours = delta.seconds // 3600
    minutes = (delta.seconds % 3600) // 60
    
    return f"{hours}h {minutes}m"

@app.post("/api/daily-challenge/start")
def start_daily_challenge(data: dict):
    """Start a daily challenge attempt"""
    username = data.get('username')
    today = get_today_date_string()
    
    # Check if user already completed today
    existing = daily_attempts_collection.find_one({
        "username": username,
        "date": today
    })
    
    if existing and existing.get('completed', False):
        raise HTTPException(status_code=400, detail="Already completed today's challenge")
    
    # Get today's challenge
    challenge = generate_daily_challenge()
    
    # Create or update attempt record
    if existing:
        daily_attempts_collection.update_one(
            {"username": username, "date": today},
            {"$set": {
                "challenge_id": str(challenge['_id']),
                "started_at": datetime.utcnow(),
                "current_problem": 0,
                "score": 0,
                "answers": [],
                "completed": False
            }}
        )
    else:
        daily_attempts_collection.insert_one({
            "username": username,
            "date": today,
            "challenge_id": str(challenge['_id']),
            "started_at": datetime.utcnow(),
            "current_problem": 0,
            "score": 0,
            "answers": [],
            "completed": False
        })
    
    return {"message": "Challenge started", "challenge_id": str(challenge['_id'])}

@app.post("/api/daily-challenge/submit")
def submit_daily_answer(attempt: DailyChallengeAttempt):
    """Submit an answer for current problem"""
    today = get_today_date_string()
    
    # Get user's attempt
    user_attempt = daily_attempts_collection.find_one({
        "username": attempt.username,
        "date": today
    })
    
    if not user_attempt:
        raise HTTPException(status_code=404, detail="No active challenge found")
    
    if user_attempt.get('completed', False):
        raise HTTPException(status_code=400, detail="Challenge already completed")
    
    # Get today's challenge
    challenge = generate_daily_challenge()
    
    # Check answer
    problem = challenge['problems'][attempt.problem_index]
    correct = str(problem['answer']).strip() == str(attempt.answer).strip()
    
    # Calculate points (bonus multiplier for daily challenge: 1.5x)
    base_points = 10 * problem['difficulty']
    points = int(base_points * 1.5) if correct else 0
    
    # Update attempt
    current_score = user_attempt.get('score', 0)
    new_score = current_score + points
    
    answers = user_attempt.get('answers', [])
    answers.append({
        "problem_index": attempt.problem_index,
        "user_answer": attempt.answer,
        "correct": correct,
        "points": points
    })
    
    daily_attempts_collection.update_one(
        {"username": attempt.username, "date": today},
        {"$set": {
            "score": new_score,
            "answers": answers,
            "current_problem": attempt.problem_index + 1
        }}
    )
    
    return {
        "correct": correct,
        "points": points,
        "total_score": new_score,
        "correct_answer": problem['answer'] if not correct else None,
        "explanation": problem.get('explanation', '') if not correct else None
    }

@app.post("/api/daily-challenge/complete")
def complete_daily_challenge(data: DailyChallengeComplete):
    """Mark daily challenge as completed"""
    today = get_today_date_string()
    
    # Get user's attempt
    user_attempt = daily_attempts_collection.find_one({
        "username": data.username,
        "date": today
    })
    
    if not user_attempt:
        raise HTTPException(status_code=404, detail="No active challenge found")
    
    # Mark as completed
    daily_attempts_collection.update_one(
        {"username": data.username, "date": today},
        {"$set": {
            "completed": True,
            "completed_at": datetime.utcnow()
        }}
    )
    
    # Calculate streak and check for badges
    streak = get_user_streak(data.username)
    badges_awarded = check_and_award_badges(data.username, streak)
    
    # Update user's total score
    final_score = user_attempt.get('score', 0)
    user = users_collection.find_one({"username": data.username})
    if user:
        new_total = user.get("total_score", 0) + final_score
        users_collection.update_one(
            {"username": data.username},
            {"$set": {"total_score": new_total}}
        )
    
    return {
        "message": "Challenge completed!",
        "final_score": final_score,
        "streak": streak,
        "badges_awarded": badges_awarded
    }

@app.get("/api/daily-challenge/leaderboard")
def get_daily_leaderboard():
    """Get today's daily challenge leaderboard"""
    today = get_today_date_string()
    
    # Get all completed attempts for today
    attempts = list(daily_attempts_collection.find({
        "date": today,
        "completed": True
    }).sort("score", DESCENDING).limit(50))
    
    leaderboard = []
    for idx, attempt in enumerate(attempts):
        leaderboard.append({
            "rank": idx + 1,
            "username": attempt['username'],
            "score": attempt.get('score', 0),
            "completed_at": attempt.get('completed_at').isoformat() if attempt.get('completed_at') else None
        })
    
    return {"leaderboard": leaderboard, "date": today}

# WebSocket Events for Multiplayer
@sio.event
async def connect(sid, environ):
    print(f"Client connected: {sid}")

@sio.event
async def disconnect(sid):
    print(f"Client disconnected: {sid}")
    # Remove from waiting players if present
    for username, data in list(waiting_players.items()):
        if data['sid'] == sid:
            del waiting_players[username]
            break

@sio.event
async def join_matchmaking(sid, data):
    """Player joins matchmaking queue"""
    username = data.get('username')
    
    if username in waiting_players:
        await sio.emit('error', {'message': 'Already in queue'}, to=sid)
        return
    
    # Add to waiting players
    waiting_players[username] = {'sid': sid, 'username': username}
    
    # Try to match with another player
    if len(waiting_players) >= 2:
        # Get two players
        players = list(waiting_players.items())[:2]
        player1_username, player1_data = players[0]
        player2_username, player2_data = players[1]
        
        # Remove from waiting
        del waiting_players[player1_username]
        del waiting_players[player2_username]
        
        # Create game room
        game_id = str(uuid.uuid4())
        
        # Generate 10 problems for the match
        problems = []
        for i in range(10):
            difficulty = min(1 + i // 3, 5)  # Increase difficulty gradually
            problem = get_problem(difficulty)
            problems.append(problem)
        
        # Store game in cache
        active_games[game_id] = {
            'players': {
                player1_username: {'sid': player1_data['sid'], 'score': 0, 'answers': []},
                player2_username: {'sid': player2_data['sid'], 'score': 0, 'answers': []}
            },
            'problems': problems,
            'current_problem': 0,
            'started_at': time.time()
        }
        
        # Join both players to game room
        await sio.enter_room(player1_data['sid'], game_id)
        await sio.enter_room(player2_data['sid'], game_id)
        
        # Notify both players
        await sio.emit('match_found', {
            'game_id': game_id,
            'opponent': player2_username,
            'player_number': 1
        }, to=player1_data['sid'])
        
        await sio.emit('match_found', {
            'game_id': game_id,
            'opponent': player1_username,
            'player_number': 2
        }, to=player2_data['sid'])
        
        # Wait a moment then start game
        await asyncio.sleep(2)
        
        # Send first problem
        first_problem = problems[0]
        await sio.emit('new_problem', {
            'problem_number': 1,
            'total_problems': 10,
            'question': first_problem['question'],
            'problem_type': first_problem['problem_type'],
            'difficulty': first_problem['difficulty'],
            'hints': first_problem['hints'],
            'time_limit': 10
        }, room=game_id)
        
    else:
        await sio.emit('waiting_for_opponent', {}, to=sid)

@sio.event
async def submit_answer(sid, data):
    """Player submits an answer"""
    game_id = data.get('game_id')
    username = data.get('username')
    answer = data.get('answer')
    time_taken = data.get('time_taken', 0)
    
    if game_id not in active_games:
        await sio.emit('error', {'message': 'Game not found'}, to=sid)
        return
    
    game = active_games[game_id]
    current_problem_idx = game['current_problem']
    
    if current_problem_idx >= len(game['problems']):
        return  # Game already ended
    
    current_problem = game['problems'][current_problem_idx]
    correct = str(answer).strip() == str(current_problem['answer']).strip()
    
    # Track analytics
    try:
        analytics_entry = {
            "username": username,
            "problem_type": current_problem['problem_type'],
            "difficulty": current_problem['difficulty'],
            "correct": correct,
            "time_taken": time_taken,
            "timestamp": datetime.utcnow()
        }
        analytics_collection.insert_one(analytics_entry)
    except:
        pass
    
    # Update player score
    if username in game['players']:
        game['players'][username]['answers'].append({
            'problem': current_problem_idx,
            'correct': correct,
            'time_taken': time_taken
        })
        
        if correct:
            # First correct answer gets points
            other_player = [p for p in game['players'].keys() if p != username][0]
            other_answered = any(
                a['problem'] == current_problem_idx 
                for a in game['players'][other_player]['answers']
            )
            
            if not other_answered:
                points = 20 + current_problem['difficulty'] * 5
                game['players'][username]['score'] += points
                
                # Notify both players
                await sio.emit('answer_result', {
                    'player': username,
                    'correct': True,
                    'first': True,
                    'points': points,
                    'explanation': current_problem['explanation']
                }, room=game_id)
            else:
                await sio.emit('answer_result', {
                    'player': username,
                    'correct': True,
                    'first': False,
                    'points': 0,
                    'explanation': current_problem['explanation']
                }, room=game_id)
        else:
            await sio.emit('answer_result', {
                'player': username,
                'correct': False,
                'explanation': current_problem['explanation']
            }, room=game_id)
        
        # Check if both players answered
        answers_count = sum(
            1 for p in game['players'].values()
            if any(a['problem'] == current_problem_idx for a in p['answers'])
        )
        
        if answers_count == 2:
            # Move to next problem
            game['current_problem'] += 1
            
            if game['current_problem'] < len(game['problems']):
                await asyncio.sleep(2)
                
                next_problem = game['problems'][game['current_problem']]
                await sio.emit('new_problem', {
                    'problem_number': game['current_problem'] + 1,
                    'total_problems': 10,
                    'question': next_problem['question'],
                    'problem_type': next_problem['problem_type'],
                    'difficulty': next_problem['difficulty'],
                    'hints': next_problem['hints'],
                    'time_limit': 10
                }, room=game_id)
            else:
                # Game ended
                players_list = list(game['players'].items())
                player1_name, player1_data = players_list[0]
                player2_name, player2_data = players_list[1]
                
                winner = player1_name if player1_data['score'] > player2_data['score'] else player2_name
                
                await sio.emit('game_ended', {
                    'winner': winner,
                    'scores': {
                        player1_name: player1_data['score'],
                        player2_name: player2_data['score']
                    }
                }, room=game_id)
                
                # Update user scores
                for player_name, player_data in game['players'].items():
                    user = users_collection.find_one({"username": player_name})
                    if user:
                        new_total = user.get("total_score", 0) + player_data['score']
                        new_highest = max(user.get("highest_score", 0), player_data['score'])
                        new_games = user.get("games_played", 0) + 1
                        
                        users_collection.update_one(
                            {"username": player_name},
                            {"$set": {
                                "total_score": new_total,
                                "highest_score": new_highest,
                                "games_played": new_games
                            }}
                        )
                
                # Remove game from cache
                del active_games[game_id]

@sio.event
async def cancel_matchmaking(sid, data):
    """Player cancels matchmaking"""
    username = data.get('username')
    if username in waiting_players:
        del waiting_players[username]
    await sio.emit('matchmaking_cancelled', {}, to=sid)

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(socket_app, host="0.0.0.0", port=8001)