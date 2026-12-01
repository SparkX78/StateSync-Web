package com.chatakedar.khazana.service;

import com.chatakedar.khazana.dto.*;
import com.chatakedar.khazana.entity.Cart;
import com.chatakedar.khazana.entity.User;
import com.chatakedar.khazana.exception.BadRequestException;
import com.chatakedar.khazana.repository.CartRepository;
import com.chatakedar.khazana.repository.UserRepository;
import com.chatakedar.khazana.security.JwtUtil;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.util.ReflectionTestUtils;

import java.lang.reflect.Proxy;
import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicLong;

import static org.junit.jupiter.api.Assertions.*;

class AuthServiceOtpTest {

    private Map<String, User> usersByEmail;
    private Map<Long, Cart> cartsByUserId;
    private AtomicLong idSeq;
    private String lastSentEmail;
    private String lastSentOtp;
    private AuthService authService;
    private PasswordEncoder passwordEncoder;

    @BeforeEach
    void setUp() {
        usersByEmail = new HashMap<>();
        cartsByUserId = new HashMap<>();
        idSeq = new AtomicLong(1);
        passwordEncoder = new BCryptPasswordEncoder();

        UserRepository userRepo = (UserRepository) Proxy.newProxyInstance(
                UserRepository.class.getClassLoader(),
                new Class[]{UserRepository.class},
                (proxy, method, args) -> switch (method.getName()) {
                    case "findByEmail" -> Optional.ofNullable(usersByEmail.get(args[0]));
                    case "existsByEmail" -> usersByEmail.containsKey(args[0]);
                    case "save" -> {
                        User u = (User) args[0];
                        if (u.getId() == null) u.setId(idSeq.getAndIncrement());
                        usersByEmail.put(u.getEmail(), u);
                        yield u;
                    }
                    default -> throw new UnsupportedOperationException(method.getName());
                }
        );

        CartRepository cartRepo = (CartRepository) Proxy.newProxyInstance(
                CartRepository.class.getClassLoader(),
                new Class[]{CartRepository.class},
                (proxy, method, args) -> switch (method.getName()) {
                    case "findByUserId" -> Optional.ofNullable(cartsByUserId.get(args[0]));
                    case "save" -> {
                        Cart c = (Cart) args[0];
                        cartsByUserId.put(c.getUser().getId(), c);
                        yield c;
                    }
                    default -> throw new UnsupportedOperationException(method.getName());
                }
        );

        JwtUtil jwtUtil = new JwtUtil();
        ReflectionTestUtils.setField(jwtUtil, "secret", "404E635266556A586E3272357538782F413F4428472B4B6250645367566B5970");
        ReflectionTestUtils.setField(jwtUtil, "expiration", 86400000L);

        AuthenticationManager authManager = authentication -> authentication;

        EmailService emailService = new EmailService(null) {
            @Override
            public void sendOtpEmail(String toEmail, String fullName, String otp) {
                lastSentEmail = toEmail;
                lastSentOtp = otp;
            }
        };

        authService = new AuthService(
                userRepo,
                cartRepo,
                passwordEncoder,
                jwtUtil,
                authManager,
                emailService
        );
    }

    @Test
    void registerSendsOtpAndVerifiesBeforeIssuingToken() {
        RegisterRequest req = new RegisterRequest("Asha Patel", "Asha@Example.com", "secret123");

        OtpResponse otpResp = authService.register(req);
        assertEquals("asha@example.com", otpResp.getEmail());
        assertTrue(otpResp.isRequiresVerification());
        assertEquals("asha@example.com", lastSentEmail);
        assertNotNull(lastSentOtp);
        assertTrue(lastSentOtp.matches("^[0-9]{6}$"));

        User stored = usersByEmail.get("asha@example.com");
        assertNotNull(stored);
        assertFalse(stored.isEmailVerified());

        // Login before OTP verification must fail
        BadRequestException unverifiedEx = assertThrows(BadRequestException.class,
                () -> authService.login(new LoginRequest("asha@example.com", "secret123")));
        assertTrue(unverifiedEx.getMessage().contains("EMAIL_NOT_VERIFIED"));

        // Wrong OTP must fail
        assertThrows(BadRequestException.class,
                () -> authService.verifyOtp(new VerifyOtpRequest("asha@example.com", "000000")));

        // Correct OTP verifies user and returns JWT
        AuthResponse authResp = authService.verifyOtp(new VerifyOtpRequest("asha@example.com", lastSentOtp));
        assertNotNull(authResp.getToken());
        assertTrue(authResp.getUser().isEmailVerified());
        assertTrue(stored.isEmailVerified());
        assertNull(stored.getOtpCode());

        // Login after verification succeeds
        AuthResponse loginResp = authService.login(new LoginRequest("asha@example.com", "secret123"));
        assertNotNull(loginResp.getToken());
    }

    @Test
    void expiredOtpIsRejected() {
        User user = new User("Asha Patel", "asha@example.com", passwordEncoder.encode("secret123"), null);
        user.setEmailVerified(false);
        user.setOtpCode(passwordEncoder.encode("123456"));
        user.setOtpExpiresAt(LocalDateTime.now().minusMinutes(1));
        usersByEmail.put("asha@example.com", user);

        BadRequestException ex = assertThrows(BadRequestException.class,
                () -> authService.verifyOtp(new VerifyOtpRequest("asha@example.com", "123456")));
        assertTrue(ex.getMessage().contains("expired"));
    }
}
