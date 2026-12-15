package com.example.beetle;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface ReminderRuleRepository extends JpaRepository<ReminderRule, String> {
    List<ReminderRule> findByUserIdOrderByNextReminderDateAscCreatedAtDesc(Long userId);
    List<ReminderRule> findByEnabledTrueAndNextReminderDateLessThanEqual(String date);
    void deleteByBeetleId(String beetleId);

    interface TelegramPreview {
        Boolean getTelegramEnabled();
        long getActiveCount();
        String getNextReminderDate();
        String getTitle();
        Integer getIntervalDays();
    }

    // Count before limiting the preview. A bound chat with no active rules still gets
    // one row with count zero, while an unbound chat returns no rows.
    @Query(value = "select summary.telegram_enabled as telegramEnabled, summary.active_count as activeCount, " +
            "r.next_reminder_date as nextReminderDate, r.title as title, r.interval_days as intervalDays " +
            "from (select s.user_id, s.telegram_enabled, count(a.user_id) as active_count " +
            "      from notification_setting s " +
            "      left join reminder_rule a on a.user_id = s.user_id and a.enabled = true " +
            "      where s.telegram_chat_id = :chatId group by s.user_id, s.telegram_enabled) summary " +
            "left join reminder_rule r on r.user_id = summary.user_id and r.enabled = true " +
            "order by r.next_reminder_date asc, r.created_at desc, r.id asc limit :maxRows", nativeQuery = true)
    List<TelegramPreview> findTelegramPreview(@Param("chatId") String chatId, @Param("maxRows") int maxRows);
}
