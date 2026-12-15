package com.example.locationBackEnd.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationConverter;
import org.springframework.security.oauth2.server.resource.authentication.JwtGrantedAuthoritiesConverter;
import org.springframework.security.web.SecurityFilterChain;

import java.util.ArrayList;
import java.util.List;

import static org.springframework.security.config.Customizer.withDefaults;

@Configuration
@EnableWebSecurity
public class SecurityConfig {

    @Bean
    public SecurityFilterChain filterChain(HttpSecurity http) throws Exception {
        http
                .csrf(AbstractHttpConfigurer::disable)
                .cors(withDefaults())
                .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(a -> a
                        .requestMatchers(HttpMethod.OPTIONS, "/**").permitAll()
                        // public
                        .requestMatchers("/auth/login", "/auth/refresh", "/auth/logout", "/users/register").permitAll()
                        .requestMatchers(HttpMethod.POST, "/contacts/send", "/contacts", "/contact", "/contact/send").permitAll()
                        .requestMatchers("/inspections/public/**", "/contracts/share/**").permitAll()
                        .requestMatchers(HttpMethod.GET, "/cars/**", "/options", "/pricing/rules", "/agency", "/agency/logo",
                                "/media/**", "/reservations/quote", "/ping").permitAll()
                        // owner only
                        .requestMatchers("/staff/**", "/agency/**", "/system/**", "/pricing/**", "/promos/**").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.DELETE, "/users/*").hasRole("ADMIN")
                        .requestMatchers("/contracts/d/**").permitAll()
                        // back-office: the owner or a staff member holding the matching permission
                        .requestMatchers("/cars/**", "/car-papers/**", "/options/**").hasAnyAuthority("ROLE_ADMIN", "PERM_MANAGE_CARS")
                        .requestMatchers("/expenses/**").hasAnyAuthority("ROLE_ADMIN", "PERM_MANAGE_MAINTENANCE")
                        .requestMatchers("/payments/**").hasAnyAuthority("ROLE_ADMIN", "PERM_MANAGE_PAYMENTS")
                        .requestMatchers("/finance/**").hasAnyAuthority("ROLE_ADMIN", "PERM_VIEW_FINANCES")
                        .requestMatchers(HttpMethod.GET, "/contacts/**", "/contact/**").hasAnyAuthority("ROLE_ADMIN", "PERM_MANAGE_MESSAGES")
                        .requestMatchers(HttpMethod.PUT, "/contacts/**").hasAnyAuthority("ROLE_ADMIN", "PERM_MANAGE_MESSAGES")
                        .requestMatchers(HttpMethod.DELETE, "/contacts/**").hasAnyAuthority("ROLE_ADMIN", "PERM_MANAGE_MESSAGES")
                        .requestMatchers("/notifications/**").hasAnyRole("ADMIN", "STAFF")
                        .requestMatchers("/rentals/**", "/inspections/reservation/**", "/reservations/*/extend/**").hasAnyAuthority("ROLE_ADMIN", "PERM_MANAGE_RESERVATIONS")
                        .requestMatchers(HttpMethod.POST, "/reservations/*/extend").hasAnyAuthority("ROLE_ADMIN", "PERM_MANAGE_RESERVATIONS")
                        .requestMatchers(HttpMethod.GET, "/users", "/reservations").hasAnyAuthority("ROLE_ADMIN", "PERM_MANAGE_RESERVATIONS")
                        .requestMatchers(HttpMethod.PUT, "/reservations/*/status", "/media/*/review").hasAnyAuthority("ROLE_ADMIN", "PERM_MANAGE_RESERVATIONS")
                        .requestMatchers(HttpMethod.DELETE, "/reservations/*").hasAnyAuthority("ROLE_ADMIN", "PERM_MANAGE_RESERVATIONS")
                        .anyRequest().authenticated())
                .oauth2ResourceServer(o -> o.jwt(j -> j.jwtAuthenticationConverter(jwtConverter())));
        return http.build();
    }

    private JwtAuthenticationConverter jwtConverter() {
        JwtAuthenticationConverter c = new JwtAuthenticationConverter();
        c.setJwtGrantedAuthoritiesConverter(jwt -> {
            List<GrantedAuthority> out = new ArrayList<>();
            String role = jwt.getClaimAsString("role");
            if (role != null) out.add(new SimpleGrantedAuthority("ROLE_" + role));
            List<String> perms = jwt.getClaimAsStringList("perms");
            if (perms != null) perms.forEach(p -> out.add(new SimpleGrantedAuthority("PERM_" + p)));
            return out;
        });
        return c;
    }

    @Bean
    public BCryptPasswordEncoder passwordEncoder() { return new BCryptPasswordEncoder(); }
}