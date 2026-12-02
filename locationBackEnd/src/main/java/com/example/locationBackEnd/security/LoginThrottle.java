package com.example.locationBackEnd.security;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

@Component
public class LoginThrottle {
    private record State(int fails, Instant first) {}
    private static final int MAX = 5;
    private static final Duration LOCK = Duration.ofMinutes(10);
    private final Map<String, State> attempts = new ConcurrentHashMap<>();

    public void check(String key) {
        State s = attempts.get(key);
        if (s != null && s.fails() >= MAX) {
            if (Instant.now().isBefore(s.first().plus(LOCK)))
                throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "Trop de tentatives. Réessayez dans quelques minutes.");
            attempts.remove(key);
        }
    }
    public void fail(String key) { attempts.merge(key, new State(1, Instant.now()), (o, n) -> new State(o.fails() + 1, o.first())); }
    public void success(String key) { attempts.remove(key); }
}