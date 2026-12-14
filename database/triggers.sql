-- =====================================================================
-- SmartPay: Digital Payment Simulator & ACID Transaction Management System
-- Trigger Demonstration: Feedback Participant Integrity Check
-- Compatible with MySQL 8.0+
-- =====================================================================

USE `smartpay_db`;

DROP TRIGGER IF EXISTS `trg_before_insert_feedback`;

DELIMITER //

-- ---------------------------------------------------------------------
-- TRIGGER: trg_before_insert_feedback
-- Type:    BEFORE INSERT ON feedback
-- Purpose: Ensure that transaction-linked feedback can only be submitted
--          by a real participant (sender or receiver) of an existing
--          transaction. General feedback (transaction_id IS NULL) is
--          permitted without restriction.
-- ---------------------------------------------------------------------
CREATE TRIGGER `trg_before_insert_feedback`
BEFORE INSERT ON `feedback`
FOR EACH ROW
BEGIN
    DECLARE v_txn_found INT DEFAULT 0;
    DECLARE v_sender_id INT DEFAULT NULL;
    DECLARE v_receiver_id INT DEFAULT NULL;

    -- Validate only when feedback is linked to a specific transaction
    IF NEW.transaction_id IS NOT NULL THEN
        -- Look up the referenced transaction and its participants
        SELECT COUNT(*), MAX(sender_id), MAX(receiver_id)
        INTO v_txn_found, v_sender_id, v_receiver_id
        FROM `transactions`
        WHERE transaction_id = NEW.transaction_id;

        -- Reject if the transaction does not exist
        IF v_txn_found = 0 THEN
            SIGNAL SQLSTATE '45000'
                SET MESSAGE_TEXT = 'Invalid feedback: Referenced transaction does not exist.';
        END IF;

        -- Reject if the user is neither the sender nor the receiver
        IF NEW.user_id <> v_sender_id AND NEW.user_id <> v_receiver_id THEN
            SIGNAL SQLSTATE '45000'
                SET MESSAGE_TEXT = 'Unauthorized feedback: User was not involved in this transaction.';
        END IF;
    END IF;
END //

DELIMITER ;
