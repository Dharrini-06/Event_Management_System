package com.eventmanagement.service;

import java.util.List;

import org.bson.Document;
import org.bson.types.ObjectId;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.data.mongodb.core.FindAndModifyOptions;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.BasicQuery;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import com.eventmanagement.api.ApiException;
import com.eventmanagement.api.RegistrationResponse;
import com.eventmanagement.model.EventDocument;
import com.eventmanagement.model.RegistrationDocument;
import com.eventmanagement.model.UserDocument;
import com.eventmanagement.repository.EventRepository;
import com.eventmanagement.repository.RegistrationRepository;
import com.eventmanagement.repository.UserRepository;

@Service
public class RegistrationService {
    private final MongoTemplate mongoTemplate;
    private final EventRepository eventRepository;
    private final RegistrationRepository registrationRepository;
    private final UserRepository userRepository;

    public RegistrationService(
        MongoTemplate mongoTemplate,
        EventRepository eventRepository,
        RegistrationRepository registrationRepository,
        UserRepository userRepository
    ) {
        this.mongoTemplate = mongoTemplate;
        this.eventRepository = eventRepository;
        this.registrationRepository = registrationRepository;
        this.userRepository = userRepository;
    }

    public RegistrationResponse register(String userId, String eventId) {
        ObjectId userObjectId = objectId(userId, "Invalid authenticated user ID");
        ObjectId eventObjectId = objectId(eventId, "Invalid event ID");

        Query seatQuery = new BasicQuery(new Document("_id", eventObjectId)
            .append("status", "OPEN")
            .append("$expr", new Document("$lt", List.of("$registered_count", "$max_capacity"))));

        EventDocument event = mongoTemplate.findAndModify(
            seatQuery,
            new Update().inc("registered_count", 1),
            FindAndModifyOptions.options().returnNew(true),
            EventDocument.class
        );

        if (event == null) {
            EventDocument existingEvent = eventRepository.findById(eventObjectId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Event not found"));

            if ("OPEN".equals(existingEvent.getStatus())
                && existingEvent.getRegisteredCount() >= existingEvent.getMaxCapacity()) {
                closeIfFull(existingEvent);
            }

            throw new ApiException(HttpStatus.CONFLICT, "This event is closed or full");
        }

        RegistrationDocument registration;
        try {
            registration = registrationRepository.save(
                new RegistrationDocument(userObjectId, eventObjectId)
            );
        } catch (DuplicateKeyException exception) {
            rollbackSeat(eventObjectId);
            throw new ApiException(HttpStatus.CONFLICT, "You are already registered for this event");
        } catch (RuntimeException exception) {
            rollbackSeat(eventObjectId);
            throw exception;
        }

        if (event.getRegisteredCount() >= event.getMaxCapacity()) {
            closeIfFull(event);
        }

        return toResponse(registration, event, null);
    }

    public List<RegistrationResponse> listMine(String userId) {
        ObjectId userObjectId = objectId(userId, "Invalid authenticated user ID");
        return registrationRepository.findByUserIdOrderByRegisteredAtDesc(userObjectId)
            .stream()
            .map(registration -> toResponse(
                registration,
                eventRepository.findById(registration.getEventId()).orElse(null),
                null
            ))
            .toList();
    }

    public List<RegistrationResponse> listForOrganizer(String organizerId, String eventId) {
        ObjectId organizerObjectId = objectId(organizerId, "Invalid authenticated user ID");
        ObjectId eventObjectId = objectId(eventId, "Invalid event ID");
        EventDocument event = eventRepository.findById(eventObjectId)
            .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Event not found"));

        if (!organizerObjectId.equals(event.getOrganizerId())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "You can only view registrations for your own events");
        }

        return registrationRepository.findByEventIdOrderByRegisteredAtDesc(eventObjectId)
            .stream()
            .map(registration -> toResponse(
                registration,
                event,
                userRepository.findById(registration.getUserId()).orElse(null)
            ))
            .toList();
    }

    public RegistrationResponse cancel(String userId, String registrationId) {
        ObjectId userObjectId = objectId(userId, "Invalid authenticated user ID");
        ObjectId registrationObjectId = objectId(registrationId, "Invalid registration ID");

        Query cancelQuery = new BasicQuery(new Document("_id", registrationObjectId)
            .append("user_id", userObjectId)
            .append("status", "CONFIRMED"));
        RegistrationDocument registration = mongoTemplate.findAndModify(
            cancelQuery,
            new Update().set("status", "CANCELLED"),
            FindAndModifyOptions.options().returnNew(true),
            RegistrationDocument.class
        );

        if (registration == null) {
            boolean exists = registrationRepository.existsById(registrationObjectId)
                && registrationRepository.findById(registrationObjectId)
                    .map(item -> userObjectId.equals(item.getUserId()))
                    .orElse(false);
            if (!exists) {
                throw new ApiException(HttpStatus.NOT_FOUND, "Registration not found");
            }
            throw new ApiException(HttpStatus.CONFLICT, "Registration is already cancelled");
        }

        Query decrementQuery = new BasicQuery(new Document("_id", registration.getEventId())
            .append("registered_count", new Document("$gt", 0)));
        var decrementResult = mongoTemplate.updateFirst(
            decrementQuery,
            new Update().inc("registered_count", -1),
            EventDocument.class
        );

        if (decrementResult.getModifiedCount() != 1) {
            Query restoreQuery = new BasicQuery(new Document("_id", registrationObjectId)
                .append("status", "CANCELLED"));
            mongoTemplate.updateFirst(restoreQuery, new Update().set("status", "CONFIRMED"),
                RegistrationDocument.class);
            throw new IllegalStateException("Could not update event capacity while cancelling registration");
        }

        EventDocument event = eventRepository.findById(registration.getEventId()).orElse(null);
        return toResponse(registration, event, null);
    }

    private void closeIfFull(EventDocument event) {
        Query query = new BasicQuery(new Document("_id", event.getId())
            .append("status", "OPEN")
            .append("registered_count", event.getRegisteredCount()));
        mongoTemplate.updateFirst(query, new Update().set("status", "CLOSED"), EventDocument.class);
    }

    private void rollbackSeat(ObjectId eventId) {
        Query query = new BasicQuery(new Document("_id", eventId)
            .append("registered_count", new Document("$gt", 0)));
        var result = mongoTemplate.updateFirst(query, new Update().inc("registered_count", -1),
            EventDocument.class);
        if (result.getModifiedCount() != 1) {
            throw new IllegalStateException("Could not restore event capacity after registration failed");
        }
    }

    private ObjectId objectId(String value, String message) {
        if (value == null || !ObjectId.isValid(value)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, message);
        }
        return new ObjectId(value);
    }

    private RegistrationResponse toResponse(
        RegistrationDocument registration,
        EventDocument event,
        UserDocument user
    ) {
        return new RegistrationResponse(
            registration.getId().toHexString(),
            registration.getStatus(),
            registration.getRegisteredAt(),
            registration.getEventId().toHexString(),
            event == null ? null : event.getTitle(),
            registration.getUserId().toHexString(),
            user == null ? null : user.getName(),
            user == null ? null : user.getEmail()
        );
    }
}
