package com.eventmanagement.repository;

import org.bson.types.ObjectId;
import org.springframework.data.mongodb.repository.MongoRepository;

import com.eventmanagement.model.EventDocument;

public interface EventRepository extends MongoRepository<EventDocument, ObjectId> {
}
