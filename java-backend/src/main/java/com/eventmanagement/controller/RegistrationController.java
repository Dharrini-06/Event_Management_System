package com.eventmanagement.controller;

import java.util.List;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;

import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.fasterxml.jackson.annotation.JsonProperty;
import com.eventmanagement.api.RegistrationResponse;
import com.eventmanagement.service.RegistrationService;

@RestController
@RequestMapping("/api/registrations")
public class RegistrationController {
    private final RegistrationService registrationService;

    public RegistrationController(RegistrationService registrationService) {
        this.registrationService = registrationService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasRole('USER')")
    public RegistrationResponse register(
        @AuthenticationPrincipal Jwt jwt,
        @Valid @RequestBody RegisterRequest request
    ) {
        return registrationService.register(jwt.getClaimAsString("id"), request.eventId());
    }

    @GetMapping("/mine")
    @PreAuthorize("hasRole('USER')")
    public List<RegistrationResponse> mine(@AuthenticationPrincipal Jwt jwt) {
        return registrationService.listMine(jwt.getClaimAsString("id"));
    }

    @GetMapping("/event/{eventId}")
    @PreAuthorize("hasRole('ORGANIZER')")
    public List<RegistrationResponse> forEvent(
        @AuthenticationPrincipal Jwt jwt,
        @PathVariable String eventId
    ) {
        return registrationService.listForOrganizer(jwt.getClaimAsString("id"), eventId);
    }

    @PatchMapping("/{registrationId}/cancel")
    @PreAuthorize("hasRole('USER')")
    public RegistrationResponse cancel(
        @AuthenticationPrincipal Jwt jwt,
        @PathVariable String registrationId
    ) {
        return registrationService.cancel(jwt.getClaimAsString("id"), registrationId);
    }

    public record RegisterRequest(
        @JsonProperty("event_id")
        @NotBlank String eventId
    ) {
    }
}
