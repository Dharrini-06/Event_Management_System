package com.eventmanagement.repository;

import org.bson.types.ObjectId;
import org.springframework.data.mongodb.repository.MongoRepository;

import com.eventmanagement.model.UserDocument;

public interface UserRepository extends MongoRepository<UserDocument, ObjectId> {
}
