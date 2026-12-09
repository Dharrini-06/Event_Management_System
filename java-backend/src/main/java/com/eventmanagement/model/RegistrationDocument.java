package com.eventmanagement.model;

import java.time.Instant;

import org.bson.types.ObjectId;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.mapping.Document;
import org.springframework.data.mongodb.core.mapping.Field;

@Document("registrations")
@CompoundIndex(name = "user_event_unique", def = "{'user_id': 1, 'event_id': 1}", unique = true)
public class RegistrationDocument {
    @Id
    private ObjectId id;

    @Field("user_id")
    private ObjectId userId;

    @Field("event_id")
    private ObjectId eventId;

    private String status;

    @Field("registered_at")
    private Instant registeredAt;

    public RegistrationDocument() {
    }

    public RegistrationDocument(ObjectId userId, ObjectId eventId) {
        this.userId = userId;
        this.eventId = eventId;
        this.status = "CONFIRMED";
        this.registeredAt = Instant.now();
    }

    public ObjectId getId() {
        return id;
    }

    public ObjectId getUserId() {
        return userId;
    }

    public ObjectId getEventId() {
        return eventId;
    }

    public String getStatus() {
        return status;
    }

    public Instant getRegisteredAt() {
        return registeredAt;
    }
}
