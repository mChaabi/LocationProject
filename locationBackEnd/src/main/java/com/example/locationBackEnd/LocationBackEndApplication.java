package com.example.locationBackEnd;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableAsync;


@EnableAsync
@SpringBootApplication
public class LocationBackEndApplication {

	public static void main(String[] args) {
		SpringApplication.run(LocationBackEndApplication.class, args);
	}

}
