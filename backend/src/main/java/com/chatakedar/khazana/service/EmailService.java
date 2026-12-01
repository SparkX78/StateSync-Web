package com.chatakedar.khazana.service;

import com.chatakedar.khazana.exception.BadRequestException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.MailException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;

@Service
public class EmailService {

    private final JavaMailSender mailSender;

    @Value("${spring.mail.username:}")
    private String mailUsername;

    @Value("${spring.mail.password:}")
    private String mailPassword;

    @Value("${app.mail.from:}")
    private String fromAddress;

    public EmailService(JavaMailSender mailSender) {
        this.mailSender = mailSender;
    }

    public void sendOtpEmail(String toEmail, String fullName, String otp) {
        if (mailUsername == null || mailUsername.isBlank() || mailPassword == null || mailPassword.isBlank()) {
            throw new BadRequestException(
                    "Email SMTP is not configured. Please set MAIL_USERNAME and MAIL_PASSWORD environment variables (e.g. Gmail address & App Password) to send OTP emails."
            );
        }

        String sender = (fromAddress != null && !fromAddress.isBlank()) ? fromAddress : mailUsername;

        SimpleMailMessage message = new SimpleMailMessage();
        message.setFrom(sender);
        message.setTo(toEmail);
        message.setSubject("ChatakeDar Khazana - Email Verification OTP");
        message.setText(
                "Hello " + fullName + ",\n\n" +
                "Welcome to ChatakeDar Khazana!\n\n" +
                "Your email verification OTP is: " + otp + "\n\n" +
                "This code is valid for 10 minutes. Please do not share this OTP with anyone.\n\n" +
                "Warm regards,\n" +
                "ChatakeDar Khazana Team"
        );

        try {
            mailSender.send(message);
        } catch (MailException ex) {
            throw new BadRequestException("Failed to send OTP email to " + toEmail + ": " + ex.getMessage());
        }
    }
}
