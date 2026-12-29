import pytest

from src.app import activities


def test_get_activities_returns_all_activity_details(client):
    # Arrange
    expected_names = set(activities)

    # Act
    response = client.get("/activities")

    # Assert
    assert response.status_code == 200
    response_activities = response.json()
    assert set(response_activities) == expected_names
    for activity in response_activities.values():
        assert {"description", "schedule", "max_participants", "participants"} <= set(
            activity
        )


def test_signup_adds_student_to_activity(client):
    # Arrange
    activity_name = "Soccer Team"
    email = "new-student@example.com"

    # Act
    response = client.post(
        f"/activities/{activity_name}/signup", params={"email": email}
    )
    updated_activity = client.get("/activities").json()[activity_name]

    # Assert
    assert response.status_code == 200
    assert response.json()["message"] == f"Signed up {email} for {activity_name}"
    assert email in updated_activity["participants"]


def test_signup_rejects_duplicate_registration(client):
    # Arrange
    activity_name = "Soccer Team"
    email = "duplicate-student@example.com"
    signup_response = client.post(
        f"/activities/{activity_name}/signup", params={"email": email}
    )
    assert signup_response.status_code == 200

    # Act
    response = client.post(
        f"/activities/{activity_name}/signup", params={"email": email}
    )
    participants = client.get("/activities").json()[activity_name]["participants"]

    # Assert
    assert response.status_code == 400
    assert response.json()["detail"] == "Student already signed up for this activity"
    assert participants.count(email) == 1


@pytest.mark.parametrize("method", ["POST", "DELETE"])
def test_activity_routes_reject_invalid_activity_names(client, method):
    # Arrange
    activity_name = "Unknown Club"
    email = "student@example.com"

    # Act
    response = client.request(
        method,
        f"/activities/{activity_name}/signup",
        params={"email": email},
    )

    # Assert
    assert response.status_code == 404
    assert response.json()["detail"] == "Activity not found"


def test_unregister_removes_registered_student(client):
    # Arrange
    activity_name = "Soccer Team"
    email = "unregister-student@example.com"
    signup_response = client.post(
        f"/activities/{activity_name}/signup", params={"email": email}
    )
    assert signup_response.status_code == 200

    # Act
    response = client.delete(
        f"/activities/{activity_name}/signup", params={"email": email}
    )
    updated_activity = client.get("/activities").json()[activity_name]

    # Assert
    assert response.status_code == 200
    assert response.json()["message"] == f"Removed {email} from {activity_name}"
    assert email not in updated_activity["participants"]


def test_unregister_rejects_non_registered_student(client):
    # Arrange
    activity_name = "Soccer Team"
    email = "not-registered@example.com"
    participants_before = client.get("/activities").json()[activity_name]["participants"]

    # Act
    response = client.delete(
        f"/activities/{activity_name}/signup", params={"email": email}
    )
    participants_after = client.get("/activities").json()[activity_name]["participants"]

    # Assert
    assert response.status_code == 404
    assert response.json()["detail"] == "Student is not signed up for this activity"
    assert participants_after == participants_before


def test_availability_updates_after_signup_and_unregister(client):
    # Arrange
    activity_name = "Soccer Team"
    email = "availability-student@example.com"
    initial_activity = client.get("/activities").json()[activity_name]
    initial_spots = (
        initial_activity["max_participants"] - len(initial_activity["participants"])
    )

    # Act
    signup_response = client.post(
        f"/activities/{activity_name}/signup", params={"email": email}
    )
    activity_after_signup = client.get("/activities").json()[activity_name]
    unregister_response = client.delete(
        f"/activities/{activity_name}/signup", params={"email": email}
    )
    activity_after_unregister = client.get("/activities").json()[activity_name]

    # Assert
    assert signup_response.status_code == 200
    assert (
        activity_after_signup["max_participants"]
        - len(activity_after_signup["participants"])
        == initial_spots - 1
    )
    assert unregister_response.status_code == 200
    assert (
        activity_after_unregister["max_participants"]
        - len(activity_after_unregister["participants"])
        == initial_spots
    )


def test_signup_rejects_full_activity_without_adding_student(client):
    # Arrange
    activity_name = "Soccer Team"
    activity = activities[activity_name]
    participant_count = activity["max_participants"] - len(activity["participants"])
    activity["participants"].extend(
        f"full-activity-student-{index}@example.com"
        for index in range(participant_count)
    )
    participants_before = list(activity["participants"])
    email = "late-student@example.com"

    # Act
    response = client.post(
        f"/activities/{activity_name}/signup", params={"email": email}
    )
    participants_after = client.get("/activities").json()[activity_name]["participants"]

    # Assert
    assert response.status_code == 400
    assert response.json()["detail"] == "Activity is full"
    assert participants_after == participants_before
    assert email not in participants_after
