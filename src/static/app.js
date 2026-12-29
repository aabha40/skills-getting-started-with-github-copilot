document.addEventListener("DOMContentLoaded", () => {
  const activitiesList = document.getElementById("activities-list");
  const activitySelect = document.getElementById("activity");
  const signupForm = document.getElementById("signup-form");
  const messageDiv = document.getElementById("message");
  const activityCards = new Map();

  function updateAvailableSpots(cardState) {
    const participantCount =
      cardState.participantsList.querySelectorAll("[data-participant]").length;
    cardState.availabilityCount.textContent =
      `${Number(cardState.activityCard.dataset.maxParticipants) - participantCount} spots left`;
    return participantCount;
  }

  function createEmptyParticipantMessage() {
    const emptyMessage = document.createElement("li");
    emptyMessage.className = "empty-participant-list";
    emptyMessage.textContent = "No students registered yet";
    return emptyMessage;
  }

  function createParticipantRow(email, activityName, cardState) {
    const participant = document.createElement("li");
    participant.dataset.participant = email;

    const participantEmail = document.createElement("span");
    participantEmail.textContent = email;

    const removeButton = document.createElement("button");
    removeButton.type = "button";
    removeButton.className = "remove-participant-button";
    removeButton.setAttribute("aria-label", `Remove ${email} from ${activityName}`);
    removeButton.title = "Remove participant";

    const icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    icon.setAttribute("viewBox", "0 0 24 24");
    icon.setAttribute("aria-hidden", "true");
    const iconPath = document.createElementNS("http://www.w3.org/2000/svg", "path");
    iconPath.setAttribute(
      "d",
      "M4 7h16M10 11v6m4-6v6M6 7l1 14h10l1-14M9 7V4h6v3"
    );
    iconPath.setAttribute("fill", "none");
    iconPath.setAttribute("stroke", "currentColor");
    iconPath.setAttribute("stroke-width", "1.8");
    iconPath.setAttribute("stroke-linecap", "round");
    iconPath.setAttribute("stroke-linejoin", "round");
    icon.appendChild(iconPath);
    removeButton.appendChild(icon);

    removeButton.addEventListener("click", async () => {
      removeButton.disabled = true;
      cardState.participantActionStatus.hidden = true;

      try {
        const response = await fetch(
          `/activities/${encodeURIComponent(activityName)}/signup?email=${encodeURIComponent(email)}`,
          { method: "DELETE" }
        );
        const result = await response.json();

        if (!response.ok) {
          throw new Error(result.detail || "Could not remove this participant.");
        }

        participant.remove();
        const remainingParticipants = updateAvailableSpots(cardState);
        if (remainingParticipants === 0) {
          cardState.participantsList.appendChild(createEmptyParticipantMessage());
        }
      } catch (error) {
        cardState.participantActionStatus.textContent =
          error instanceof Error
            ? error.message
            : "Could not remove this participant. Please try again.";
        cardState.participantActionStatus.hidden = false;
        removeButton.disabled = false;
        console.error("Error removing participant:", error);
      }
    });

    participant.append(participantEmail, removeButton);
    return participant;
  }

  // Function to fetch activities from API
  async function fetchActivities() {
    try {
      const response = await fetch("/activities");
      if (!response.ok) {
        throw new Error("Failed to fetch activities");
      }

      const activities = await response.json();

      // Clear loading message
      activitiesList.replaceChildren();
      activitySelect.replaceChildren(new Option("-- Select an activity --", ""));
      activityCards.clear();

      // Populate activities list
      Object.entries(activities).forEach(([name, details]) => {
        const activityCard = document.createElement("div");
        activityCard.className = "activity-card";

        const spotsLeft = details.max_participants - details.participants.length;
        const title = document.createElement("h4");
        title.textContent = name;

        const description = document.createElement("p");
        description.textContent = details.description;

        const schedule = document.createElement("p");
        const scheduleLabel = document.createElement("strong");
        scheduleLabel.textContent = "Schedule: ";
        schedule.append(scheduleLabel, details.schedule);

        const availability = document.createElement("p");
        const availabilityLabel = document.createElement("strong");
        availabilityLabel.textContent = "Availability: ";
        const availabilityText = document.createElement("span");
        availabilityText.textContent = `${spotsLeft} spots left`;
        availability.append(availabilityLabel, availabilityText);
        activityCard.dataset.maxParticipants = details.max_participants;

        const participantsHeading = document.createElement("h5");
        participantsHeading.textContent = "Participants";

        const participantsList = document.createElement("ul");
        participantsList.className = "participant-list";
        const participantActionStatus = document.createElement("p");
        participantActionStatus.className = "participant-action-status";
        participantActionStatus.setAttribute("role", "status");
        participantActionStatus.hidden = true;

        const cardState = {
          activityCard,
          participantsList,
          availabilityCount: availabilityText,
          participantActionStatus,
        };
        activityCards.set(name, cardState);

        if (details.participants.length === 0) {
          participantsList.appendChild(createEmptyParticipantMessage());
        } else {
          details.participants.forEach((email) => {
            participantsList.appendChild(createParticipantRow(email, name, cardState));
          });
        }

        activityCard.append(
          title,
          description,
          schedule,
          availability,
          participantsHeading,
          participantsList,
          participantActionStatus
        );
        activitiesList.appendChild(activityCard);

        activitySelect.appendChild(new Option(name, name));
      });
    } catch (error) {
      activitiesList.textContent = "Failed to load activities. Please try again later.";
      console.error("Error fetching activities:", error);
    }
  }

  // Handle form submission
  signupForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const email = document.getElementById("email").value;
    const activity = document.getElementById("activity").value;

    try {
      const response = await fetch(
        `/activities/${encodeURIComponent(activity)}/signup?email=${encodeURIComponent(email)}`,
        {
          method: "POST",
        }
      );

      const result = await response.json();

      if (response.ok) {
        messageDiv.textContent = result.message;
        messageDiv.className = "success";

        const cardState = activityCards.get(activity);
        cardState.participantsList.querySelector(".empty-participant-list")?.remove();
        cardState.participantsList.appendChild(
          createParticipantRow(email, activity, cardState)
        );
        updateAvailableSpots(cardState);

        signupForm.reset();
      } else {
        messageDiv.textContent = result.detail || "An error occurred";
        messageDiv.className = "error";
      }

      messageDiv.classList.remove("hidden");

      // Hide message after 5 seconds
      setTimeout(() => {
        messageDiv.classList.add("hidden");
      }, 5000);
    } catch (error) {
      messageDiv.textContent = "Failed to sign up. Please try again.";
      messageDiv.className = "error";
      messageDiv.classList.remove("hidden");
      console.error("Error signing up:", error);
    }
  });

  // Initialize app
  fetchActivities();
});
