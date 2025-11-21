create or replace view eu_order_line_by_product as
select t.order_id,
         t.order_no,
         (case when REGEXP_COUNT(t.customer_pi_no, '-') > 4 then SUBSTR(t.customer_pi_no, 1, REGEXP_INSTR(t.customer_pi_no, '-', 1, 5)-1) else t.customer_pi_no end) as customer_pi_no,
         --t.inter_company_po,
         t.releases_batch,
         t.product,
         t.power as power,
         max(t.customer_name) as customer_name,
         sum(t.qty) as sum_qty,
         sum(t.qty*t.power) as watts
    from tri_in_order_line t
   group by t.order_id,
            t.order_no,
            (case when REGEXP_COUNT(t.customer_pi_no, '-') > 4 then SUBSTR(t.customer_pi_no, 1, REGEXP_INSTR(t.customer_pi_no, '-', 1, 5)-1) else t.customer_pi_no end),
            --t.inter_company_po,
            t.releases_batch,
            t.product,
            t.power;
