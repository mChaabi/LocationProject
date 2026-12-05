package com.example.locationBackEnd.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationConverter;
import org.springframework.security.oauth2.server.resource.authentication.JwtGrantedAuthoritiesConverter;
import org.springframework.security.web.SecurityFilterChain;

import static org.springframework.security.config.Customizer.withDefaults;

@Configuration
@EnableWebSecurity
public class SecurityConfig {

    @Bean
    public SecurityFilterChain filterChain(HttpSecurity http) throws Exception {
        http
                .csrf(AbstractHttpConfigurer::disable)                      // stateless API: no cookies, no CSRF risk
                .cors(withDefaults())
                .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(a -> a
                        .requestMatchers(HttpMethod.OPTIONS, "/**").permitAll()
                        // public
                        .requestMatchers("/auth/login", "/auth/refresh", "/auth/logout", "/users/register").permitAll()
                        .requestMatchers(HttpMethod.POST, "/contacts/send").permitAll()
                        .requestMatchers("/inspections/public/**", "/contracts/share/**").permitAll()
                        .requestMatchers(HttpMethod.GET, "/cars/**", "/options","/ping", "/pricing/rules", "/agency", "/agency/logo",
                                "/media/**", "/reservations/quote").permitAll()          // /media/** is checked file by file in the controller
                        // admin only
                        .requestMatchers("/cars/**", "/options/**", "/pricing/**", "/promos/**", "/agency/**",
                                "/notifications/**", "/system/**", "/inspections/reservation/**").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.GET, "/users", "/reservations").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.PUT, "/reservations/*/status", "/media/*/review").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.DELETE, "/reservations/*", "/users/*").hasRole("ADMIN")
                        .anyRequest().authenticated())

                .oauth2ResourceServer(o -> o.jwt(j -> j.jwtAuthenticationConverter(jwtConverter())));
        return http.build();
    }

    private JwtAuthenticationConverter jwtConverter() {
        JwtGrantedAuthoritiesConverter roles = new JwtGrantedAuthoritiesConverter();
        roles.setAuthoritiesClaimName("role");
        roles.setAuthorityPrefix("ROLE_");
        JwtAuthenticationConverter c = new JwtAuthenticationConverter();
        c.setJwtGrantedAuthoritiesConverter(roles);
        return c;
    }

    @Bean
    public BCryptPasswordEncoder passwordEncoder() { return new BCryptPasswordEncoder(); }
}