package com.eventmanagement.repository;

import java.util.List;

import org.bson.types.ObjectId;
import org.springframework.data.mongodb.repository.MongoRepository;

import com.eventmanagement.model.RegistrationDocument;

public interface RegistrationRepository extends MongoRepository<RegistrationDocument, ObjectId> {
    List<RegistrationDocument> findByUserIdOrderByRegisteredAtDesc(ObjectId userId);

    List<RegistrationDocument> findByEventIdOrderByRegisteredAtDesc(ObjectId eventId);
}
