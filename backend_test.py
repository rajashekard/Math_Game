#!/usr/bin/env python3
"""
Comprehensive Backend API Testing for Math Game - Including Daily Challenge Feature
Tests all backend endpoints with various scenarios
"""

import requests
import json
import sys
import time
from datetime import datetime, timedelta

# Backend URL from environment
BACKEND_URL = "https://mathgame-app.preview.emergentagent.com"

class MathGameAPITester:
    def __init__(self):
        self.base_url = BACKEND_URL
        self.test_results = []
        self.test_users = []
        
    def log_test(self, test_name, success, details="", response_data=None):
        """Log test results"""
        result = {
            "test": test_name,
            "success": success,
            "details": details,
            "response_data": response_data,
            "timestamp": datetime.now().isoformat()
        }
        self.test_results.append(result)
        status = "✅ PASS" if success else "❌ FAIL"
        print(f"{status}: {test_name}")
        if details:
            print(f"   Details: {details}")
        if not success and response_data:
            print(f"   Response: {response_data}")
        print()

    def test_root_endpoint(self):
        """Test the root endpoint - Note: Root serves frontend, not backend API"""
        try:
            response = requests.get(f"{self.base_url}/")
            if response.status_code == 200:
                # Root endpoint serves frontend HTML, not JSON API
                if "html" in response.text.lower() or "<!doctype" in response.text.lower():
                    self.log_test("Root Endpoint", True, "Frontend served correctly at root")
                else:
                    self.log_test("Root Endpoint", False, "Unexpected response format", response.text[:200])
            else:
                self.log_test("Root Endpoint", False, f"Status code: {response.status_code}", response.text)
        except Exception as e:
            self.log_test("Root Endpoint", False, f"Exception: {str(e)}")

    def test_user_registration(self):
        """Test user registration endpoint"""
        # Test successful registration
        test_user = {
            "username": f"testuser_{datetime.now().strftime('%Y%m%d_%H%M%S')}",
            "password": "securepassword123"
        }
        
        try:
            response = requests.post(f"{self.base_url}/api/auth/register", json=test_user)
            if response.status_code == 200:
                data = response.json()
                if data.get("username") == test_user["username"]:
                    self.test_users.append(test_user)
                    self.log_test("User Registration - Success", True, f"User {test_user['username']} registered")
                else:
                    self.log_test("User Registration - Success", False, "Username mismatch in response", data)
            else:
                self.log_test("User Registration - Success", False, f"Status code: {response.status_code}", response.text)
        except Exception as e:
            self.log_test("User Registration - Success", False, f"Exception: {str(e)}")

        # Test duplicate username
        if self.test_users:
            try:
                response = requests.post(f"{self.base_url}/api/auth/register", json=self.test_users[0])
                if response.status_code == 400:
                    data = response.json()
                    if "already exists" in data.get("detail", "").lower():
                        self.log_test("User Registration - Duplicate Rejection", True, "Correctly rejected duplicate username")
                    else:
                        self.log_test("User Registration - Duplicate Rejection", False, "Wrong error message", data)
                else:
                    self.log_test("User Registration - Duplicate Rejection", False, f"Wrong status code: {response.status_code}", response.text)
            except Exception as e:
                self.log_test("User Registration - Duplicate Rejection", False, f"Exception: {str(e)}")

        # Test validation errors (missing username)
        try:
            invalid_user = {"password": "password123"}  # Missing username field
            response = requests.post(f"{self.base_url}/api/auth/register", json=invalid_user)
            if response.status_code in [400, 422]:
                self.log_test("User Registration - Validation Error", True, "Correctly rejected missing username")
            else:
                self.log_test("User Registration - Validation Error", False, f"Status code: {response.status_code}", response.text)
        except Exception as e:
            self.log_test("User Registration - Validation Error", False, f"Exception: {str(e)}")

    def test_user_login(self):
        """Test user login endpoint"""
        if not self.test_users:
            self.log_test("User Login - No Test Users", False, "No test users available for login testing")
            return

        test_user = self.test_users[0]

        # Test successful login
        try:
            response = requests.post(f"{self.base_url}/api/auth/login", json=test_user)
            if response.status_code == 200:
                data = response.json()
                expected_fields = ["message", "username", "total_score", "highest_score", "games_played"]
                if all(field in data for field in expected_fields):
                    self.log_test("User Login - Success", True, f"User {test_user['username']} logged in successfully")
                else:
                    missing_fields = [field for field in expected_fields if field not in data]
                    self.log_test("User Login - Success", False, f"Missing fields: {missing_fields}", data)
            else:
                self.log_test("User Login - Success", False, f"Status code: {response.status_code}", response.text)
        except Exception as e:
            self.log_test("User Login - Success", False, f"Exception: {str(e)}")

        # Test wrong password
        try:
            wrong_creds = {"username": test_user["username"], "password": "wrongpassword"}
            response = requests.post(f"{self.base_url}/api/auth/login", json=wrong_creds)
            if response.status_code == 401:
                self.log_test("User Login - Wrong Password", True, "Correctly rejected wrong password")
            else:
                self.log_test("User Login - Wrong Password", False, f"Status code: {response.status_code}", response.text)
        except Exception as e:
            self.log_test("User Login - Wrong Password", False, f"Exception: {str(e)}")

        # Test non-existent user
        try:
            fake_user = {"username": "nonexistentuser123456", "password": "password"}
            response = requests.post(f"{self.base_url}/api/auth/login", json=fake_user)
            if response.status_code == 401:
                self.log_test("User Login - Non-existent User", True, "Correctly rejected non-existent user")
            else:
                self.log_test("User Login - Non-existent User", False, f"Status code: {response.status_code}", response.text)
        except Exception as e:
            self.log_test("User Login - Non-existent User", False, f"Exception: {str(e)}")

    def test_get_user_info(self):
        """Test get user info endpoint"""
        if not self.test_users:
            self.log_test("Get User Info - No Test Users", False, "No test users available")
            return

        test_user = self.test_users[0]

        # Test successful user info retrieval
        try:
            response = requests.get(f"{self.base_url}/api/auth/me/{test_user['username']}")
            if response.status_code == 200:
                data = response.json()
                expected_fields = ["username", "total_score", "highest_score", "games_played"]
                if all(field in data for field in expected_fields):
                    self.log_test("Get User Info - Success", True, f"Retrieved info for {test_user['username']}")
                else:
                    missing_fields = [field for field in expected_fields if field not in data]
                    self.log_test("Get User Info - Success", False, f"Missing fields: {missing_fields}", data)
            else:
                self.log_test("Get User Info - Success", False, f"Status code: {response.status_code}", response.text)
        except Exception as e:
            self.log_test("Get User Info - Success", False, f"Exception: {str(e)}")

        # Test non-existent user
        try:
            response = requests.get(f"{self.base_url}/api/auth/me/nonexistentuser123456")
            if response.status_code == 404:
                self.log_test("Get User Info - Non-existent User", True, "Correctly returned 404 for non-existent user")
            else:
                self.log_test("Get User Info - Non-existent User", False, f"Status code: {response.status_code}", response.text)
        except Exception as e:
            self.log_test("Get User Info - Non-existent User", False, f"Exception: {str(e)}")

    def test_submit_game_score(self):
        """Test game score submission endpoint"""
        if not self.test_users:
            self.log_test("Submit Game Score - No Test Users", False, "No test users available")
            return

        test_user = self.test_users[0]

        # Test first score submission
        game_score1 = {
            "username": test_user["username"],
            "score": 150,
            "problems_solved": 10,
            "difficulty_reached": 3
        }

        try:
            response = requests.post(f"{self.base_url}/api/game/submit-score", json=game_score1)
            if response.status_code == 200:
                data = response.json()
                expected_fields = ["message", "total_score", "highest_score", "games_played"]
                if all(field in data for field in expected_fields):
                    if data["total_score"] == 150 and data["highest_score"] == 150 and data["games_played"] == 1:
                        self.log_test("Submit Game Score - First Score", True, "First score submitted correctly")
                    else:
                        self.log_test("Submit Game Score - First Score", False, f"Incorrect score calculation", data)
                else:
                    missing_fields = [field for field in expected_fields if field not in data]
                    self.log_test("Submit Game Score - First Score", False, f"Missing fields: {missing_fields}", data)
            else:
                self.log_test("Submit Game Score - First Score", False, f"Status code: {response.status_code}", response.text)
        except Exception as e:
            self.log_test("Submit Game Score - First Score", False, f"Exception: {str(e)}")

        # Test second score submission (accumulation test)
        game_score2 = {
            "username": test_user["username"],
            "score": 200,
            "problems_solved": 15,
            "difficulty_reached": 4
        }

        try:
            response = requests.post(f"{self.base_url}/api/game/submit-score", json=game_score2)
            if response.status_code == 200:
                data = response.json()
                if data["total_score"] == 350 and data["highest_score"] == 200 and data["games_played"] == 2:
                    self.log_test("Submit Game Score - Score Accumulation", True, "Score accumulation working correctly")
                else:
                    self.log_test("Submit Game Score - Score Accumulation", False, f"Incorrect accumulation: total={data.get('total_score')}, highest={data.get('highest_score')}, games={data.get('games_played')}", data)
            else:
                self.log_test("Submit Game Score - Score Accumulation", False, f"Status code: {response.status_code}", response.text)
        except Exception as e:
            self.log_test("Submit Game Score - Score Accumulation", False, f"Exception: {str(e)}")

        # Test third score submission (lower score - highest should not change)
        game_score3 = {
            "username": test_user["username"],
            "score": 100,
            "problems_solved": 8,
            "difficulty_reached": 2
        }

        try:
            response = requests.post(f"{self.base_url}/api/game/submit-score", json=game_score3)
            if response.status_code == 200:
                data = response.json()
                if data["total_score"] == 450 and data["highest_score"] == 200 and data["games_played"] == 3:
                    self.log_test("Submit Game Score - Highest Score Logic", True, "Highest score logic working correctly")
                else:
                    self.log_test("Submit Game Score - Highest Score Logic", False, f"Incorrect highest score logic: total={data.get('total_score')}, highest={data.get('highest_score')}, games={data.get('games_played')}", data)
            else:
                self.log_test("Submit Game Score - Highest Score Logic", False, f"Status code: {response.status_code}", response.text)
        except Exception as e:
            self.log_test("Submit Game Score - Highest Score Logic", False, f"Exception: {str(e)}")

        # Test non-existent user
        try:
            invalid_score = {
                "username": "nonexistentuser123456",
                "score": 100,
                "problems_solved": 5,
                "difficulty_reached": 1
            }
            response = requests.post(f"{self.base_url}/api/game/submit-score", json=invalid_score)
            if response.status_code == 404:
                self.log_test("Submit Game Score - Non-existent User", True, "Correctly rejected score for non-existent user")
            else:
                self.log_test("Submit Game Score - Non-existent User", False, f"Status code: {response.status_code}", response.text)
        except Exception as e:
            self.log_test("Submit Game Score - Non-existent User", False, f"Exception: {str(e)}")

    def create_additional_test_users(self):
        """Create additional users for leaderboard testing"""
        additional_users = [
            {"username": f"player1_{datetime.now().strftime('%Y%m%d_%H%M%S')}", "password": "pass123"},
            {"username": f"player2_{datetime.now().strftime('%Y%m%d_%H%M%S')}", "password": "pass123"},
            {"username": f"player3_{datetime.now().strftime('%Y%m%d_%H%M%S')}", "password": "pass123"}
        ]

        for user in additional_users:
            try:
                response = requests.post(f"{self.base_url}/api/auth/register", json=user)
                if response.status_code == 200:
                    self.test_users.append(user)
            except Exception as e:
                print(f"Failed to create additional user {user['username']}: {e}")

        # Submit different scores for each user
        scores = [
            {"username": additional_users[0]["username"], "score": 500, "problems_solved": 20, "difficulty_reached": 5},
            {"username": additional_users[1]["username"], "score": 300, "problems_solved": 15, "difficulty_reached": 3},
            {"username": additional_users[2]["username"], "score": 800, "problems_solved": 25, "difficulty_reached": 6}
        ]

        for score in scores:
            try:
                requests.post(f"{self.base_url}/api/game/submit-score", json=score)
            except Exception as e:
                print(f"Failed to submit score for {score['username']}: {e}")

    def test_leaderboard(self):
        """Test leaderboard endpoint"""
        # Create additional users for better leaderboard testing
        self.create_additional_test_users()

        try:
            response = requests.get(f"{self.base_url}/api/leaderboard")
            if response.status_code == 200:
                data = response.json()
                if "leaderboard" in data:
                    leaderboard = data["leaderboard"]
                    if len(leaderboard) > 0:
                        # Check if leaderboard is sorted by total_score (descending)
                        is_sorted = True
                        for i in range(len(leaderboard) - 1):
                            if leaderboard[i]["total_score"] < leaderboard[i + 1]["total_score"]:
                                is_sorted = False
                                break

                        # Check if ranks are correct
                        ranks_correct = True
                        for i, entry in enumerate(leaderboard):
                            if entry["rank"] != i + 1:
                                ranks_correct = False
                                break

                        if is_sorted and ranks_correct:
                            self.log_test("Leaderboard - Sorting and Ranking", True, f"Leaderboard correctly sorted with {len(leaderboard)} entries")
                        else:
                            issues = []
                            if not is_sorted:
                                issues.append("not sorted by total_score")
                            if not ranks_correct:
                                issues.append("incorrect ranking")
                            self.log_test("Leaderboard - Sorting and Ranking", False, f"Issues: {', '.join(issues)}", leaderboard[:5])
                    else:
                        self.log_test("Leaderboard - Sorting and Ranking", False, "Empty leaderboard", data)
                else:
                    self.log_test("Leaderboard - Sorting and Ranking", False, "No leaderboard field in response", data)
            else:
                self.log_test("Leaderboard - Sorting and Ranking", False, f"Status code: {response.status_code}", response.text)
        except Exception as e:
            self.log_test("Leaderboard - Sorting and Ranking", False, f"Exception: {str(e)}")

    def test_user_stats(self):
        """Test user stats endpoint"""
        if not self.test_users:
            self.log_test("User Stats - No Test Users", False, "No test users available")
            return

        test_user = self.test_users[0]

        try:
            response = requests.get(f"{self.base_url}/api/user/stats/{test_user['username']}")
            if response.status_code == 200:
                data = response.json()
                expected_fields = ["username", "total_score", "highest_score", "games_played", "rank", "recent_games"]
                if all(field in data for field in expected_fields):
                    # Check if rank is a positive integer
                    if isinstance(data["rank"], int) and data["rank"] > 0:
                        # Check if recent_games is a list
                        if isinstance(data["recent_games"], list):
                            self.log_test("User Stats - Success", True, f"Stats retrieved for {test_user['username']}, rank: {data['rank']}")
                        else:
                            self.log_test("User Stats - Success", False, "recent_games is not a list", data)
                    else:
                        self.log_test("User Stats - Success", False, f"Invalid rank: {data.get('rank')}", data)
                else:
                    missing_fields = [field for field in expected_fields if field not in data]
                    self.log_test("User Stats - Success", False, f"Missing fields: {missing_fields}", data)
            else:
                self.log_test("User Stats - Success", False, f"Status code: {response.status_code}", response.text)
        except Exception as e:
            self.log_test("User Stats - Success", False, f"Exception: {str(e)}")

        # Test non-existent user
        try:
            response = requests.get(f"{self.base_url}/api/user/stats/nonexistentuser123456")
            if response.status_code == 404:
                self.log_test("User Stats - Non-existent User", True, "Correctly returned 404 for non-existent user")
            else:
                self.log_test("User Stats - Non-existent User", False, f"Status code: {response.status_code}", response.text)
        except Exception as e:
            self.log_test("User Stats - Non-existent User", False, f"Exception: {str(e)}")

    def setup_daily_challenge_user(self):
        """Create test user for daily challenge testing"""
        print("\n=== Setting up Daily Challenge test user ===")
        
        daily_user = {
            "username": "dailytester",
            "password": "test123"
        }
        
        # Try to register test user
        try:
            response = requests.post(f"{self.base_url}/api/auth/register", json=daily_user)
            
            if response.status_code == 200:
                self.log_test("Daily Challenge User Registration", True, "Test user created successfully")
                return daily_user
            elif response.status_code == 400 and "already exists" in response.text:
                self.log_test("Daily Challenge User Registration", True, "Test user already exists (expected)")
                return daily_user
            else:
                self.log_test("Daily Challenge User Registration", False, f"Unexpected response: {response.status_code}", response.json())
                return None
                
        except Exception as e:
            self.log_test("Daily Challenge User Registration", False, f"Exception: {str(e)}")
            return None

    def test_daily_challenge_today(self):
        """Test GET /api/daily-challenge/today"""
        print("\n=== Testing Get Today's Daily Challenge ===")
        
        try:
            response = requests.get(f"{self.base_url}/api/daily-challenge/today")
            
            if response.status_code == 200:
                data = response.json()
                
                # Verify response structure
                required_fields = ["challenge_id", "date", "problems", "total_problems"]
                missing_fields = [field for field in required_fields if field not in data]
                
                if missing_fields:
                    self.log_test("Daily Challenge Today - Structure", False, 
                                  f"Missing fields: {missing_fields}", data)
                    return None
                
                # Verify 10 problems
                if data["total_problems"] != 10:
                    self.log_test("Daily Challenge Today - Problem Count", False, 
                                  f"Expected 10 problems, got {data['total_problems']}", data)
                    return None
                
                if len(data["problems"]) != 10:
                    self.log_test("Daily Challenge Today - Problems Array", False, 
                                  f"Expected 10 problems in array, got {len(data['problems'])}", data)
                    return None
                
                # Verify problem structure (should not contain answers)
                problem_issues = []
                difficulty_counts = {"easy": 0, "medium": 0, "hard": 0}
                
                for i, problem in enumerate(data["problems"]):
                    required_problem_fields = ["question", "problem_type", "difficulty", "hints"]
                    missing_problem_fields = [field for field in required_problem_fields if field not in problem]
                    
                    if missing_problem_fields:
                        problem_issues.append(f"Problem {i+1} missing: {missing_problem_fields}")
                    
                    if "answer" in problem:
                        problem_issues.append(f"Problem {i+1} contains answer (should be hidden)")
                    
                    # Count difficulty distribution
                    difficulty = problem.get("difficulty", 0)
                    if difficulty in [1, 2]:
                        difficulty_counts["easy"] += 1
                    elif difficulty in [3, 4]:
                        difficulty_counts["medium"] += 1
                    elif difficulty == 5:
                        difficulty_counts["hard"] += 1
                
                if problem_issues:
                    self.log_test("Daily Challenge Today - Problem Structure", False, 
                                  f"Issues: {'; '.join(problem_issues)}", data)
                    return None
                
                # Verify difficulty distribution (3 easy, 4 medium, 3 hard)
                expected_distribution = {"easy": 3, "medium": 4, "hard": 3}
                if difficulty_counts != expected_distribution:
                    self.log_test("Daily Challenge Today - Difficulty Distribution", False, 
                                  f"Expected {expected_distribution}, got {difficulty_counts}", data)
                else:
                    self.log_test("Daily Challenge Today - Difficulty Distribution", True, 
                                  "Correct distribution: 3 easy, 4 medium, 3 hard")
                
                self.log_test("Daily Challenge Today", True, 
                              f"Challenge retrieved successfully with {data['total_problems']} problems")
                
                return data["challenge_id"]
                
            else:
                self.log_test("Daily Challenge Today", False, 
                              f"HTTP {response.status_code}", response.text)
                return None
                
        except Exception as e:
            self.log_test("Daily Challenge Today", False, f"Exception: {str(e)}")
            return None

    def test_daily_challenge_status_new_user(self, username):
        """Test GET /api/daily-challenge/status/{username} for new user"""
        print("\n=== Testing Daily Challenge Status (New User) ===")
        
        try:
            response = requests.get(f"{self.base_url}/api/daily-challenge/status/{username}")
            
            if response.status_code == 200:
                data = response.json()
                
                # Verify response structure
                required_fields = ["completed_today", "streak", "today_score", "badges", "next_challenge_in"]
                missing_fields = [field for field in required_fields if field not in data]
                
                if missing_fields:
                    self.log_test("Daily Challenge Status - Structure", False, 
                                  f"Missing fields: {missing_fields}", data)
                    return False
                
                # Verify new user defaults
                if data["completed_today"] != False:
                    self.log_test("Daily Challenge Status - Completed Today", False, 
                                  f"Expected False, got {data['completed_today']}", data)
                    return False
                
                if data["streak"] != 0:
                    self.log_test("Daily Challenge Status - Streak", False, 
                                  f"Expected 0, got {data['streak']}", data)
                    return False
                
                if data["today_score"] != 0:
                    self.log_test("Daily Challenge Status - Today Score", False, 
                                  f"Expected 0, got {data['today_score']}", data)
                    return False
                
                if not isinstance(data["badges"], list):
                    self.log_test("Daily Challenge Status - Badges Type", False, 
                                  f"Expected list, got {type(data['badges'])}", data)
                    return False
                
                if len(data["badges"]) != 0:
                    self.log_test("Daily Challenge Status - Badges Count", False, 
                                  f"Expected 0 badges for new user, got {len(data['badges'])}", data)
                    return False
                
                self.log_test("Daily Challenge Status (New User)", True, 
                              "All fields correct for new user: not completed, 0 streak, 0 score, no badges")
                return True
                
            else:
                self.log_test("Daily Challenge Status (New User)", False, 
                              f"HTTP {response.status_code}", response.text)
                return False
                
        except Exception as e:
            self.log_test("Daily Challenge Status (New User)", False, f"Exception: {str(e)}")
            return False

    def test_daily_challenge_start(self, username):
        """Test POST /api/daily-challenge/start"""
        print("\n=== Testing Start Daily Challenge ===")
        
        try:
            response = requests.post(f"{self.base_url}/api/daily-challenge/start", json={
                "username": username
            })
            
            if response.status_code == 200:
                data = response.json()
                
                # Verify response structure
                required_fields = ["message", "challenge_id"]
                missing_fields = [field for field in required_fields if field not in data]
                
                if missing_fields:
                    self.log_test("Daily Challenge Start - Structure", False, 
                                  f"Missing fields: {missing_fields}", data)
                    return None
                
                if not data["challenge_id"]:
                    self.log_test("Daily Challenge Start - Challenge ID", False, 
                                  "Challenge ID is empty", data)
                    return None
                
                self.log_test("Daily Challenge Start", True, 
                              f"Challenge started successfully: {data['message']}")
                
                return data["challenge_id"]
                
            else:
                self.log_test("Daily Challenge Start", False, 
                              f"HTTP {response.status_code}", response.text)
                return None
                
        except Exception as e:
            self.log_test("Daily Challenge Start", False, f"Exception: {str(e)}")
            return None

    def test_daily_challenge_submit_answers(self, username, challenge_id):
        """Test POST /api/daily-challenge/submit with correct and incorrect answers"""
        print("\n=== Testing Submit Daily Challenge Answers ===")
        
        if not challenge_id:
            self.log_test("Daily Challenge Submit Answers", False, "No challenge_id available")
            return False
        
        # Test submitting a few wrong answers first
        test_cases = [
            {"problem_index": 0, "answer": "wrong_answer", "expected_correct": False},
            {"problem_index": 1, "answer": "another_wrong", "expected_correct": False},
        ]
        
        total_score = 0
        
        for i, test_case in enumerate(test_cases):
            try:
                response = requests.post(f"{self.base_url}/api/daily-challenge/submit", json={
                    "username": username,
                    "challenge_id": challenge_id,
                    "problem_index": test_case["problem_index"],
                    "answer": test_case["answer"]
                })
                
                if response.status_code == 200:
                    data = response.json()
                    
                    # Verify response structure
                    required_fields = ["correct", "points", "total_score"]
                    missing_fields = [field for field in required_fields if field not in data]
                    
                    if missing_fields:
                        self.log_test(f"Daily Challenge Submit Answer {i+1} - Structure", False, 
                                      f"Missing fields: {missing_fields}", data)
                        continue
                    
                    # Verify correctness
                    if data["correct"] != test_case["expected_correct"]:
                        self.log_test(f"Daily Challenge Submit Answer {i+1} - Correctness", False, 
                                      f"Expected {test_case['expected_correct']}, got {data['correct']}", data)
                        continue
                    
                    # Verify points (should be 0 for wrong answers)
                    if not data["correct"] and data["points"] != 0:
                        self.log_test(f"Daily Challenge Submit Answer {i+1} - Points", False, 
                                      f"Expected 0 points for wrong answer, got {data['points']}", data)
                        continue
                    
                    total_score = data["total_score"]
                    
                    self.log_test(f"Daily Challenge Submit Answer {i+1}", True, 
                                  f"Answer submitted: correct={data['correct']}, points={data['points']}")
                    
                else:
                    self.log_test(f"Daily Challenge Submit Answer {i+1}", False, 
                                  f"HTTP {response.status_code}", response.text)
                    
            except Exception as e:
                self.log_test(f"Daily Challenge Submit Answer {i+1}", False, f"Exception: {str(e)}")
        
        # Test submitting some common answers to try to get a correct one
        common_answers = ["1", "2", "3", "4", "5", "10", "15", "20", "25", "30", "42", "100"]
        
        for answer in common_answers[:5]:  # Try first 5 common answers
            try:
                response = requests.post(f"{self.base_url}/api/daily-challenge/submit", json={
                    "username": username,
                    "challenge_id": challenge_id,
                    "problem_index": 2,  # Try problem 3
                    "answer": answer
                })
                
                if response.status_code == 200:
                    data = response.json()
                    if data["correct"]:
                        # Verify 1.5x multiplier
                        if data["points"] > 0:
                            # Points should be base_points * 1.5
                            # Base points = 10 * difficulty, so for difficulty 1-5, we expect 15-75 points
                            if data["points"] >= 15:  # Minimum for difficulty 1 with 1.5x
                                self.log_test("Daily Challenge Submit Correct Answer - 1.5x Multiplier", True, 
                                              f"Correct answer with 1.5x multiplier: {data['points']} points")
                            else:
                                self.log_test("Daily Challenge Submit Correct Answer - 1.5x Multiplier", False, 
                                              f"Points too low for 1.5x multiplier: {data['points']}")
                        break
                
            except Exception as e:
                self.log_test("Daily Challenge Submit Correct Answer Test", False, f"Exception: {str(e)}")
        
        return True

    def test_daily_challenge_complete(self, username, challenge_id):
        """Test POST /api/daily-challenge/complete"""
        print("\n=== Testing Complete Daily Challenge ===")
        
        if not challenge_id:
            self.log_test("Daily Challenge Complete", False, "No challenge_id available")
            return False
        
        try:
            response = requests.post(f"{self.base_url}/api/daily-challenge/complete", json={
                "username": username,
                "challenge_id": challenge_id
            })
            
            if response.status_code == 200:
                data = response.json()
                
                # Verify response structure
                required_fields = ["message", "final_score", "streak", "badges_awarded"]
                missing_fields = [field for field in required_fields if field not in data]
                
                if missing_fields:
                    self.log_test("Daily Challenge Complete - Structure", False, 
                                  f"Missing fields: {missing_fields}", data)
                    return False
                
                # Verify streak increment (should be 1 for first completion)
                if data["streak"] < 1:
                    self.log_test("Daily Challenge Complete - Streak", False, 
                                  f"Expected streak >= 1, got {data['streak']}", data)
                    return False
                
                # Verify badges_awarded is a list
                if not isinstance(data["badges_awarded"], list):
                    self.log_test("Daily Challenge Complete - Badges Type", False, 
                                  f"Expected list, got {type(data['badges_awarded'])}", data)
                    return False
                
                self.log_test("Daily Challenge Complete", True, 
                              f"Challenge completed: score={data['final_score']}, streak={data['streak']}")
                
                return True
                
            else:
                self.log_test("Daily Challenge Complete", False, 
                              f"HTTP {response.status_code}", response.text)
                return False
                
        except Exception as e:
            self.log_test("Daily Challenge Complete", False, f"Exception: {str(e)}")
            return False

    def test_daily_challenge_second_attempt(self, username):
        """Test attempting to start challenge again same day - should return error"""
        print("\n=== Testing Second Attempt Same Day ===")
        
        try:
            response = requests.post(f"{self.base_url}/api/daily-challenge/start", json={
                "username": username
            })
            
            if response.status_code == 400:
                # This is expected - user already completed today
                self.log_test("Daily Challenge Second Attempt Prevention", True, 
                              "Correctly prevented second attempt on same day")
                return True
            elif response.status_code == 200:
                self.log_test("Daily Challenge Second Attempt Prevention", False, 
                              "Should not allow second attempt on same day", response.json())
                return False
            else:
                self.log_test("Daily Challenge Second Attempt Prevention", False, 
                              f"Unexpected HTTP {response.status_code}", response.text)
                return False
                
        except Exception as e:
            self.log_test("Daily Challenge Second Attempt Prevention", False, f"Exception: {str(e)}")
            return False

    def test_daily_challenge_status_after_completion(self, username):
        """Test user status after completing challenge"""
        print("\n=== Testing Daily Challenge Status After Completion ===")
        
        try:
            response = requests.get(f"{self.base_url}/api/daily-challenge/status/{username}")
            
            if response.status_code == 200:
                data = response.json()
                
                # Verify completion status
                if data["completed_today"] != True:
                    self.log_test("Daily Challenge Status After Completion - Completed", False, 
                                  f"Expected True, got {data['completed_today']}", data)
                    return False
                
                # Verify streak is at least 1
                if data["streak"] < 1:
                    self.log_test("Daily Challenge Status After Completion - Streak", False, 
                                  f"Expected streak >= 1, got {data['streak']}", data)
                    return False
                
                # Verify today_score is greater than or equal to 0
                if data["today_score"] < 0:
                    self.log_test("Daily Challenge Status After Completion - Score", False, 
                                  f"Expected score >= 0, got {data['today_score']}", data)
                    return False
                
                self.log_test("Daily Challenge Status After Completion", True, 
                              f"Status updated correctly: completed=True, streak={data['streak']}, score={data['today_score']}")
                
                return True
                
            else:
                self.log_test("Daily Challenge Status After Completion", False, 
                              f"HTTP {response.status_code}", response.text)
                return False
                
        except Exception as e:
            self.log_test("Daily Challenge Status After Completion", False, f"Exception: {str(e)}")
            return False

    def test_daily_challenge_leaderboard(self):
        """Test GET /api/daily-challenge/leaderboard"""
        print("\n=== Testing Daily Challenge Leaderboard ===")
        
        try:
            response = requests.get(f"{self.base_url}/api/daily-challenge/leaderboard")
            
            if response.status_code == 200:
                data = response.json()
                
                # Verify response structure
                required_fields = ["leaderboard", "date"]
                missing_fields = [field for field in required_fields if field not in data]
                
                if missing_fields:
                    self.log_test("Daily Challenge Leaderboard - Structure", False, 
                                  f"Missing fields: {missing_fields}", data)
                    return False
                
                # Verify leaderboard is a list
                if not isinstance(data["leaderboard"], list):
                    self.log_test("Daily Challenge Leaderboard - Type", False, 
                                  f"Expected list, got {type(data['leaderboard'])}", data)
                    return False
                
                # Verify our test user is in the leaderboard (if any entries exist)
                if len(data["leaderboard"]) > 0:
                    user_found = False
                    for entry in data["leaderboard"]:
                        if entry.get("username") == "dailytester":
                            user_found = True
                            
                            # Verify entry structure
                            required_entry_fields = ["rank", "username", "score", "completed_at"]
                            missing_entry_fields = [field for field in required_entry_fields if field not in entry]
                            
                            if missing_entry_fields:
                                self.log_test("Daily Challenge Leaderboard - Entry Structure", False, 
                                              f"Missing entry fields: {missing_entry_fields}", entry)
                                return False
                            
                            # Verify rank is positive
                            if entry["rank"] < 1:
                                self.log_test("Daily Challenge Leaderboard - Rank", False, 
                                              f"Invalid rank: {entry['rank']}", entry)
                                return False
                            
                            break
                    
                    # Verify sorting (scores should be in descending order)
                    scores = [entry.get("score", 0) for entry in data["leaderboard"]]
                    if scores != sorted(scores, reverse=True):
                        self.log_test("Daily Challenge Leaderboard - Sorting", False, 
                                      "Leaderboard not sorted by score descending", data)
                        return False
                
                self.log_test("Daily Challenge Leaderboard", True, 
                              f"Leaderboard working correctly with {len(data['leaderboard'])} entries")
                
                return True
                
            else:
                self.log_test("Daily Challenge Leaderboard", False, 
                              f"HTTP {response.status_code}", response.text)
                return False
                
        except Exception as e:
            self.log_test("Daily Challenge Leaderboard", False, f"Exception: {str(e)}")
            return False

    def run_daily_challenge_tests(self):
        """Run all Daily Challenge API tests"""
        print("\n" + "="*60)
        print("🚀 DAILY CHALLENGE API TESTING")
        print("="*60)
        
        # Setup test user
        daily_user = self.setup_daily_challenge_user()
        if not daily_user:
            self.log_test("Daily Challenge Tests", False, "Could not setup test user")
            return
        
        username = daily_user["username"]
        
        # Core functionality tests
        challenge_id = self.test_daily_challenge_today()
        self.test_daily_challenge_status_new_user(username)
        
        if challenge_id:
            started_challenge_id = self.test_daily_challenge_start(username)
            if started_challenge_id:
                self.test_daily_challenge_submit_answers(username, started_challenge_id)
                self.test_daily_challenge_complete(username, started_challenge_id)
                
                # Edge case tests
                self.test_daily_challenge_second_attempt(username)
                self.test_daily_challenge_status_after_completion(username)
        
        self.test_daily_challenge_leaderboard()

    def run_all_tests(self):
        """Run all backend API tests"""
        print("=" * 60)
        print("MATH GAME BACKEND API COMPREHENSIVE TESTING")
        print("=" * 60)
        print(f"Backend URL: {self.base_url}")
        print(f"Test started at: {datetime.now().isoformat()}")
        print()

        # Run existing tests in order
        self.test_root_endpoint()
        self.test_user_registration()
        self.test_user_login()
        self.test_get_user_info()
        self.test_submit_game_score()
        self.test_leaderboard()
        self.test_user_stats()
        
        # Run Daily Challenge tests
        self.run_daily_challenge_tests()

        # Summary
        print("\n" + "=" * 60)
        print("📊 COMPREHENSIVE TEST SUMMARY")
        print("=" * 60)
        
        total_tests = len(self.test_results)
        passed_tests = sum(1 for result in self.test_results if result["success"])
        failed_tests = total_tests - passed_tests
        
        print(f"Total Tests: {total_tests}")
        print(f"✅ Passed: {passed_tests}")
        print(f"❌ Failed: {failed_tests}")
        print(f"Success Rate: {(passed_tests/total_tests)*100:.1f}%")
        print()

        if failed_tests > 0:
            print("🔍 FAILED TESTS:")
            for result in self.test_results:
                if not result["success"]:
                    print(f"  ❌ {result['test']}: {result['details']}")
            print()

        print("Test completed at:", datetime.now().isoformat())
        return passed_tests, failed_tests, self.test_results

if __name__ == "__main__":
    tester = MathGameAPITester()
    passed, failed, results = tester.run_all_tests()
    
    # Exit with error code if any tests failed
    sys.exit(0 if failed == 0 else 1)