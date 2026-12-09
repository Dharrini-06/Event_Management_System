package com.eventmanagement.api;

import java.time.Instant;

import com.fasterxml.jackson.annotation.JsonProperty;

public record RegistrationResponse(
    String id,
    String status,
    @JsonProperty("registered_at") Instant registeredAt,
    @JsonProperty("event_id") String eventId,
    @JsonProperty("event_title") String eventTitle,
    @JsonProperty("user_id") String userId,
    @JsonProperty("user_name") String userName,
    @JsonProperty("user_email") String userEmail
) {
}
