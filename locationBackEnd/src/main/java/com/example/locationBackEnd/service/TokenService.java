package com.example.locationBackEnd.service;

import com.example.locationBackEnd.dto.UserResponseDTO;
import com.example.locationBackEnd.entity.RefreshToken;
import com.example.locationBackEnd.entity.User;
import com.example.locationBackEnd.mapper.UserMapper;
import com.example.locationBackEnd.repository.RefreshTokenRepository;
import com.example.locationBackEnd.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Base64;
import java.util.HexFormat;

@Service
@RequiredArgsConstructor
public class TokenService {

    public record AuthResponse(String accessToken, String refreshToken, long expiresIn, UserResponseDTO user) {}

    private static final SecureRandom RANDOM = new SecureRandom();
    private final JwtEncoder encoder;
    private final RefreshTokenRepository refreshTokens;
    private final UserRepository users;
    private final UserMapper mapper;
    @Value("${app.jwt.access-ttl-minutes:30}") private long accessMinutes;
    @Value("${app.jwt.refresh-ttl-days:30}") private long refreshDays;

    @Transactional
    public AuthResponse issue(User u) {
        Instant now = Instant.now();
        String access = sign(JwtClaimsSet.builder().issuer("autodrive").issuedAt(now)
                .expiresAt(now.plus(accessMinutes, ChronoUnit.MINUTES)).subject(String.valueOf(u.getId()))
                .claim("role", u.getRole().toUpperCase()).claim("email", u.getEmail()).claim("perms", u.permissionList()).build());

        byte[] bytes = new byte[32];
        RANDOM.nextBytes(bytes);
        String raw = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
        RefreshToken t = new RefreshToken();
        t.setUserId(u.getId());
        t.setTokenHash(sha256(raw));
        t.setExpiresAt(now.plus(refreshDays, ChronoUnit.DAYS));
        refreshTokens.save(t);
        return new AuthResponse(access, raw, accessMinutes * 60, mapper.toResponse(u));
    }

    /** Each refresh token works once: it is replaced by a new one */
    @Transactional
    public AuthResponse refresh(String raw) {
        RefreshToken t = refreshTokens.findByTokenHash(sha256(raw)).orElseThrow(TokenService::expired);
        if (t.isRevoked() || t.getExpiresAt().isBefore(Instant.now())) throw expired();
        t.setRevoked(true);
        refreshTokens.save(t);
        return issue(users.findById(t.getUserId()).orElseThrow(TokenService::expired));
    }

    @Transactional
    public void revoke(String raw) {
        refreshTokens.findByTokenHash(sha256(raw)).ifPresent(t -> { t.setRevoked(true); refreshTokens.save(t); });
    }

    /** One-hour link for a single file (video player cannot send headers) */
    public String mediaToken(String mediaId) {
        Instant now = Instant.now();
        return sign(JwtClaimsSet.builder().issuer("autodrive").issuedAt(now).expiresAt(now.plus(60, ChronoUnit.MINUTES))
                .subject("media").claim("media", mediaId).build());
    }

    private String sign(JwtClaimsSet claims) {
        return encoder.encode(JwtEncoderParameters.from(JwsHeader.with(MacAlgorithm.HS256).build(), claims)).getTokenValue();
    }
    private static ResponseStatusException expired() { return new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Session expirée"); }
    private static String sha256(String s) {
        try { return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(s.getBytes(StandardCharsets.UTF_8))); }
        catch (NoSuchAlgorithmException e) { throw new IllegalStateException(e); }
    }
}
