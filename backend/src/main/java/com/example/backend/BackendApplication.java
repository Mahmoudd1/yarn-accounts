package com.example.backend;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

@SpringBootApplication
public class BackendApplication {

	public static void main(String[] args) {
		SpringApplication application = new SpringApplication(BackendApplication.class);
		// Runs once the environment is resolved and before the context refreshes,
		// so unsafe settings stop the app before Hibernate can touch the schema.
		application.addListeners(new DeploymentSafetyCheck());
		application.run(args);
	}

}
