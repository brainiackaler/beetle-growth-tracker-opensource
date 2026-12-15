package com.example.beetle;

import org.hibernate.SessionFactory;
import org.hibernate.stat.Statistics;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.boot.test.autoconfigure.orm.jpa.TestEntityManager;
import org.springframework.context.annotation.Import;

import java.util.Arrays;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

@DataJpaTest(showSql = false, properties = {
        "spring.jpa.properties.hibernate.generate_statistics=true",
        "logging.level.org.hibernate.engine.internal.StatisticalLoggingSessionEventListener=OFF"
})
@Import(TelegramCommandService.class)
class TelegramCommandServiceTest {
    @Autowired
    private TestEntityManager em;
    @Autowired
    private TelegramCommandService commandService;

    @BeforeEach
    void bindChat() {
        NotificationSetting setting = new NotificationSetting();
        setting.setUserId(1L);
        setting.setTelegramChatId("123456789");
        setting.setTelegramEnabled(true);
        em.persist(setting);
    }

    @Test
    void previewsCountOnlyOwnActiveRulesAndLimitRowsInOneQuery() {
        reminder(2L, "其他账号", "2026-07-01", true);
        reminder(1L, "已停用", "2026-07-02", false);
        reminder(1L, "较早创建", "2026-07-03", true).setCreatedAt("2026-06-01 08:00:00");
        reminder(1L, "较晚创建", "2026-07-03", true).setCreatedAt("2026-06-02 08:00:00");
        for (int day = 4; day <= 9; day++) {
            reminder(1L, "提醒" + day, "2026-07-0" + day, true);
        }
        em.flush();
        em.clear();

        assertEquals("Telegram 通知：已启用\n启用中的提醒：8 条\n下一条：2026-07-03 · 较晚创建",
                preview(" STATUS ", 1));
        assertEquals("近期启用提醒（共 8 条）：\n" +
                "\n1. 2026-07-03 · 较晚创建\n   每 14 天" +
                "\n2. 2026-07-03 · 较早创建\n   每 14 天" +
                "\n3. 2026-07-04 · 提醒4\n   每 14 天" +
                "\n4. 2026-07-05 · 提醒5\n   每 14 天" +
                "\n5. 2026-07-06 · 提醒6\n   每 14 天" +
                "\n\n另有 3 条，请在网页中查看。", preview("reminders", 5));
    }

    @Test
    void simultaneousRulesHaveTheSameFirstResultAtBothLimits() {
        for (String id : Arrays.asList("b", "a")) {
            ReminderRule rule = new ReminderRule();
            rule.setId(id);
            rule.setUserId(1L);
            rule.setTitle("提醒" + id);
            rule.setNextReminderDate("2026-07-03");
            rule.setCreatedAt("2026-06-01 08:00:00");
            em.persist(rule);
        }
        assertTrue(commandService.handle("123456789", "status").endsWith("2026-07-03 · 提醒a"));
        assertTrue(commandService.handle("123456789", "reminders").contains("1. 2026-07-03 · 提醒a"));
    }

    @Test
    void emptyPreviewDoesNotLoseBindingOrExposeOtherUsers() {
        reminder(1L, "已停用", "2026-07-01", false);
        reminder(2L, "其他账号", "2026-07-02", true);
        assertEquals("Telegram 通知：已启用\n启用中的提醒：0 条", commandService.handle("123456789", "status"));
        assertTrue(commandService.handle("123456789", "reminders").contains("当前没有启用中的提醒"));
    }

    @Test
    void pauseAndResumeAreReflectedImmediatelyWithoutHidingRules() {
        reminder(1L, "开产房", "2026-07-26", true);
        assertTrue(commandService.handle("123456789", "pause").contains("已暂停"));
        assertEquals("Telegram 通知：已暂停\n启用中的提醒：1 条\n下一条：2026-07-26 · 开产房",
                commandService.handle("123456789", "status"));
        assertEquals("近期启用提醒（共 1 条）：\n\n1. 2026-07-26 · 开产房\n   每 14 天",
                commandService.handle("123456789", "reminders"));
        assertTrue(commandService.handle("123456789", "resume").contains("已恢复"));
        assertTrue(commandService.handle("123456789", "status").contains("已启用"));
    }

    @Test
    void unboundAccountCannotReadReminders() {
        reminder(1L, "开产房", "2026-07-26", true);
        for (String command : Arrays.asList("status", "reminders")) {
            assertTrue(commandService.handle("999", command).contains("尚未绑定"));
            assertTrue(commandService.handle(" ", command).contains("尚未绑定"));
        }
    }

    private String preview(String command, int expectedRows) {
        Statistics stats = em.getEntityManager().getEntityManagerFactory()
                .unwrap(SessionFactory.class).getStatistics();
        stats.clear();
        String reply = commandService.handle(" 123456789 ", command);
        assertEquals(1, stats.getPrepareStatementCount());
        assertEquals(0, stats.getEntityLoadCount());
        assertEquals(expectedRows, Arrays.stream(stats.getQueries())
                .mapToLong(query -> stats.getQueryStatistics(query).getExecutionRowCount()).sum());
        return reply;
    }

    private ReminderRule reminder(long userId, String title, String date, boolean enabled) {
        ReminderRule rule = new ReminderRule();
        rule.setUserId(userId);
        rule.setTitle(title);
        rule.setNextReminderDate(date);
        rule.setIntervalDays(14);
        rule.setEnabled(enabled);
        return em.persist(rule);
    }
}
