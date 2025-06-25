create or replace view eu_order_line_by_product as
select t.order_id,
       t.order_no,
       t.customer_pi_no,
       t.inter_company_po,
       t.releases_batch,
       t.product,
       sum(t.qty) as sum_qty
  from tri_in_order_line t
 group by t.order_id,
          t.order_no,
          t.customer_pi_no,
          t.inter_company_po,
          t.releases_batch,
          t.product
