package com.chatakedar.khazana.service;

import com.chatakedar.khazana.dto.*;
import com.chatakedar.khazana.entity.Cart;
import com.chatakedar.khazana.entity.User;
import com.chatakedar.khazana.exception.BadRequestException;
import com.chatakedar.khazana.exception.ResourceNotFoundException;
import com.chatakedar.khazana.repository.CartRepository;
import com.chatakedar.khazana.repository.UserRepository;
import com.chatakedar.khazana.security.JwtUtil;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.Optional;

@Service
public class AuthService {

    private static final int OTP_EXPIRY_MINUTES = 10;
    private static final SecureRandom SECURE_RANDOM = new SecureRandom();

    private final UserRepository userRepository;
    private final CartRepository cartRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtUtil jwtUtil;
    private final AuthenticationManager authenticationManager;
    private final EmailService emailService;

    public AuthService(UserRepository userRepository,
                       CartRepository cartRepository,
                       PasswordEncoder passwordEncoder,
                       JwtUtil jwtUtil,
                       AuthenticationManager authenticationManager,
                       EmailService emailService) {
        this.userRepository = userRepository;
        this.cartRepository = cartRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtUtil = jwtUtil;
        this.authenticationManager = authenticationManager;
        this.emailService = emailService;
    }

    private String normalizeEmail(String email) {
        return email == null ? "" : email.trim().toLowerCase();
    }

    private String generateSixDigitOtp() {
        int code = 100000 + SECURE_RANDOM.nextInt(900000);
        return String.valueOf(code);
    }

    @Transactional
    public OtpResponse register(RegisterRequest request) {
        String email = normalizeEmail(request.getEmail());
        Optional<User> existingOpt = userRepository.findByEmail(email);

        User user;
        if (existingOpt.isPresent()) {
            User existing = existingOpt.get();
            if (existing.isEmailVerified()) {
                throw new BadRequestException("Email is already registered: " + email);
            }
            user = existing;
            user.setFullName(request.getFullName().trim());
            user.setPassword(passwordEncoder.encode(request.getPassword()));
        } else {
            user = new User(
                    request.getFullName().trim(),
                    email,
                    passwordEncoder.encode(request.getPassword()),
                    null
            );
            user.setEmailVerified(false);
        }

        String otp = generateSixDigitOtp();
        user.setOtpCode(passwordEncoder.encode(otp));
        user.setOtpExpiresAt(LocalDateTime.now().plusMinutes(OTP_EXPIRY_MINUTES));

        User savedUser = userRepository.save(user);

        if (cartRepository.findByUserId(savedUser.getId()).isEmpty()) {
            cartRepository.save(new Cart(savedUser));
        }

        emailService.sendOtpEmail(savedUser.getEmail(), savedUser.getFullName(), otp);

        return new OtpResponse(savedUser.getEmail(), true);
    }

    @Transactional
    public AuthResponse verifyOtp(VerifyOtpRequest request) {
        String email = normalizeEmail(request.getEmail());
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new ResourceNotFoundException("No registration found for email: " + email));

        if (user.getOtpCode() == null || user.getOtpExpiresAt() == null) {
            throw new BadRequestException("No active OTP found. Please request a new OTP.");
        }

        if (LocalDateTime.now().isAfter(user.getOtpExpiresAt())) {
            throw new BadRequestException("OTP has expired. Please request a new OTP.");
        }

        if (!passwordEncoder.matches(request.getOtp().trim(), user.getOtpCode())) {
            throw new BadRequestException("Invalid OTP. Please check the code sent to your email.");
        }

        user.setEmailVerified(true);
        user.setOtpCode(null);
        user.setOtpExpiresAt(null);
        User verifiedUser = userRepository.save(user);

        if (cartRepository.findByUserId(verifiedUser.getId()).isEmpty()) {
            cartRepository.save(new Cart(verifiedUser));
        }

        String token = jwtUtil.generateToken(verifiedUser.getEmail());
        return new AuthResponse(token, mapToUserDTO(verifiedUser));
    }

    @Transactional
    public OtpResponse resendOtp(ResendOtpRequest request) {
        String email = normalizeEmail(request.getEmail());
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new ResourceNotFoundException("No account found with email: " + email));

        if (user.isEmailVerified()) {
            throw new BadRequestException("Email is already verified. Please login.");
        }

        String otp = generateSixDigitOtp();
        user.setOtpCode(passwordEncoder.encode(otp));
        user.setOtpExpiresAt(LocalDateTime.now().plusMinutes(OTP_EXPIRY_MINUTES));
        userRepository.save(user);

        emailService.sendOtpEmail(user.getEmail(), user.getFullName(), otp);

        return new OtpResponse(user.getEmail(), true);
    }

    public AuthResponse login(LoginRequest request) {
        String email = normalizeEmail(request.getEmail());
        authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(email, request.getPassword())
        );

        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        if (!user.isEmailVerified()) {
            throw new BadRequestException("EMAIL_NOT_VERIFIED: Please verify your email using the OTP sent to " + email + " before logging in.");
        }

        String token = jwtUtil.generateToken(user.getEmail());
        UserDTO userDTO = mapToUserDTO(user);

        return new AuthResponse(token, userDTO);
    }

    public UserDTO getCurrentUser(String email) {
        User user = userRepository.findByEmail(normalizeEmail(email))
                .orElseThrow(() -> new ResourceNotFoundException("User not found with email: " + email));
        return mapToUserDTO(user);
    }

    @Transactional
    public UserDTO updateProfile(String email, UpdateProfileRequest request) {
        User user = userRepository.findByEmail(normalizeEmail(email))
                .orElseThrow(() -> new ResourceNotFoundException("User not found with email: " + email));

        user.setFullName(request.getFullName().trim());
        user.setPhone(request.getPhone() != null ? request.getPhone().trim() : null);

        User updated = userRepository.save(user);
        return mapToUserDTO(updated);
    }

    public UserDTO mapToUserDTO(User user) {
        return new UserDTO(
                user.getId(),
                user.getFullName(),
                user.getEmail(),
                user.getPhone(),
                user.isEmailVerified(),
                user.getCreatedAt()
        );
    }
}
