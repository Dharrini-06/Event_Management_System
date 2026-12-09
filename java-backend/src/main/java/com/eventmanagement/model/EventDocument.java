package com.eventmanagement.model;

import java.time.Instant;

import org.bson.types.ObjectId;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;
import org.springframework.data.mongodb.core.mapping.Field;

@Document("events")
public class EventDocument {
    @Id
    private ObjectId id;

    private String title;

    private String description;

    @Field("event_date")
    private Instant eventDate;

    @Field("max_capacity")
    private int maxCapacity;

    @Field("registered_count")
    private int registeredCount;

    private String status;

    @Field("organizer_id")
    private ObjectId organizerId;

    public ObjectId getId() {
        return id;
    }

    public String getTitle() {
        return title;
    }

    public int getMaxCapacity() {
        return maxCapacity;
    }

    public int getRegisteredCount() {
        return registeredCount;
    }

    public String getStatus() {
        return status;
    }

    public ObjectId getOrganizerId() {
        return organizerId;
    }
}
