package mz.lhuvuka.partitions;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.net.ConnectException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.DefaultCorsProcessor;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Encaminha /api/gateway/{porta}/... para a repartição que corre nessa porta, no mesmo servidor.
 * Assim, num alojamento com um só endereço público, as repartições não precisam de portas
 * abertas. A autenticação é feita pela própria repartição.
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
public class PartitionGatewayFilter extends OncePerRequestFilter {
  private static final Pattern PATH = Pattern.compile("^/api/gateway/(\\d{4,5})(/.*)$");
  /** Cabeçalhos da ligação, que não passam de um lado para o outro. */
  private static final Set<String> SKIPPED = Set.of("host", "connection", "content-length",
      "expect", "upgrade", "keep-alive", "transfer-encoding", "te", "trailer", "origin", "referer",
      "x-forwarded-for", "vary");

  private final SystemPartitionRepository partitions;
  private final CorsConfiguration cors = new CorsConfiguration();
  private final HttpClient client = HttpClient.newBuilder().version(HttpClient.Version.HTTP_1_1).build();
  private volatile List<Integer> ports = List.of();
  private volatile long readAt;

  public PartitionGatewayFilter(SystemPartitionRepository partitions,
      @Value("${cacoin.cors.allowed-origins:http://localhost:5173,http://127.0.0.1:5173}")
          String origins) {
    this.partitions = partitions;
    cors.setAllowedOrigins(Arrays.stream(origins.split(",")).map(String::trim)
        .filter(origin -> !origin.isEmpty()).toList());
    cors.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
    cors.addAllowedHeader("*");
    cors.setMaxAge(3600L);
  }

  @Override
  protected boolean shouldNotFilter(HttpServletRequest request) {
    return !request.getRequestURI().startsWith("/api/gateway/");
  }

  @Override
  protected void doFilterInternal(
      HttpServletRequest request, HttpServletResponse response, FilterChain chain)
      throws ServletException, IOException {
    if (!new DefaultCorsProcessor().processRequest(cors, request, response)
        || "OPTIONS".equalsIgnoreCase(request.getMethod())) {
      return;
    }
    Matcher path = PATH.matcher(request.getRequestURI());
    // Só portas de repartições activas: nunca um porto ou servidor escolhido por quem pede.
    if (!path.matches() || path.group(2).contains("..")
        || !activePorts().contains(Integer.parseInt(path.group(1)))) {
      fail(response, 404, "A repartição não foi encontrada ou está inactiva");
      return;
    }
    String query = request.getQueryString() == null ? "" : "?" + request.getQueryString();
    URI target = URI.create(
        "http://127.0.0.1:" + path.group(1) + "/api" + path.group(2) + query);

    boolean body = request.getContentLengthLong() > 0
        || request.getHeader("Transfer-Encoding") != null;
    HttpRequest.Builder forward = HttpRequest.newBuilder(target).method(request.getMethod(),
        body ? HttpRequest.BodyPublishers.ofInputStream(() -> stream(request))
            : HttpRequest.BodyPublishers.noBody());
    for (String name : Collections.list(request.getHeaderNames())) {
      if (!SKIPPED.contains(name.toLowerCase())) {
        for (String value : Collections.list(request.getHeaders(name))) {
          forward.header(name, value);
        }
      }
    }
    forward.header("X-Forwarded-For", request.getRemoteAddr());

    try {
      HttpResponse<InputStream> answer =
          client.send(forward.build(), HttpResponse.BodyHandlers.ofInputStream());
      response.setStatus(answer.statusCode());
      answer.headers().map().forEach((name, values) -> {
        String key = name.toLowerCase();
        if (!SKIPPED.contains(key) && !key.startsWith(":") && !key.startsWith("access-control-")) {
          values.forEach(value -> response.addHeader(name, value));
        }
      });
      try (InputStream content = answer.body()) {
        content.transferTo(response.getOutputStream());
      }
    } catch (ConnectException exception) {
      fail(response, 503, "A repartição ainda está a arrancar ou parou. Tente daqui a um minuto.");
    } catch (InterruptedException exception) {
      Thread.currentThread().interrupt();
      fail(response, 503, "O pedido à repartição foi interrompido");
    }
  }

  private List<Integer> activePorts() {
    if (System.currentTimeMillis() - readAt > 5000) {
      ports = partitions.findAll().stream()
          .filter(item -> item.isActive() && item.getPort() != null)
          .map(SystemPartition::getPort).toList();
      readAt = System.currentTimeMillis();
    }
    return ports;
  }

  private static InputStream stream(HttpServletRequest request) {
    try {
      return request.getInputStream();
    } catch (IOException exception) {
      throw new UncheckedIOException(exception);
    }
  }

  private static void fail(HttpServletResponse response, int status, String message)
      throws IOException {
    response.setStatus(status);
    response.setContentType("application/json;charset=UTF-8");
    response.getOutputStream().write(
        ("{\"message\":\"" + message + "\"}").getBytes(StandardCharsets.UTF_8));
  }
}
