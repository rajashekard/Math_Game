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

    def run_all_tests(self):
        """Run all backend API tests"""
        print("=" * 60)
        print("MATH GAME BACKEND API COMPREHENSIVE TESTING")
        print("=" * 60)
        print(f"Backend URL: {self.base_url}")
        print(f"Test started at: {datetime.now().isoformat()}")
        print()

        # Run tests in order
        self.test_root_endpoint()
        self.test_user_registration()
        self.test_user_login()
        self.test_get_user_info()
        self.test_submit_game_score()
        self.test_leaderboard()
        self.test_user_stats()

        # Summary
        print("=" * 60)
        print("TEST SUMMARY")
        print("=" * 60)
        
        total_tests = len(self.test_results)
        passed_tests = sum(1 for result in self.test_results if result["success"])
        failed_tests = total_tests - passed_tests
        
        print(f"Total Tests: {total_tests}")
        print(f"Passed: {passed_tests}")
        print(f"Failed: {failed_tests}")
        print(f"Success Rate: {(passed_tests/total_tests)*100:.1f}%")
        print()

        if failed_tests > 0:
            print("FAILED TESTS:")
            for result in self.test_results:
                if not result["success"]:
                    print(f"❌ {result['test']}: {result['details']}")
            print()

        print("Test completed at:", datetime.now().isoformat())
        return passed_tests, failed_tests, self.test_results

if __name__ == "__main__":
    tester = MathGameAPITester()
    passed, failed, results = tester.run_all_tests()
    
    # Exit with error code if any tests failed
    sys.exit(0 if failed == 0 else 1)