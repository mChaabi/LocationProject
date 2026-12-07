package com.example.locationBackEnd.security;

import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;

import java.util.Set;
import java.util.stream.Collectors;

@Component("perms")
public class Perms {
    public boolean can(String... wanted) {
        Authentication a = SecurityContextHolder.getContext().getAuthentication();
        if (a == null) return false;
        Set<String> have = a.getAuthorities().stream().map(GrantedAuthority::getAuthority).collect(Collectors.toSet());
        if (have.contains("ROLE_ADMIN")) return true;
        for (String w : wanted) if (have.contains("PERM_" + w)) return true;
        return false;
    }
}