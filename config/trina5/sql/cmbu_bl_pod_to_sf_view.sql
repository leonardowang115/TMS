
CREATE VIEW tm_bl_pod_to_sf_view AS select  pod_no,
                                                    to_char(image_path) image_path,
                                                    pi_no
                                                    FROM (select TLP.POD_NO as pod_no,
                                                    iess.image_address as image_path,
                                                    bs.pi_no as pi_no
                                                    from tri_tm_lw_pod tlp
                                                    left join tri_tm_ie_shipmentstatus iess
                                                    on iess.pod_no = tlp.id
                                                    left join tri_tm_shipment bs
                                                    on bs.shipment_no = tlp.shipment_no
                                                    WHERE iess.STATUS_CODE_GID IN ('TRINA.POD_APP', 'TRINA.POD_MANUAL')
                                                    and iess.image_address IS NOT NULL
                                                    and tlp.sf_status in ('未提交','推送失败')
                                                    and bs.pi_no is not null
                                                    and bs.pi_no like 'A%'
                                                    and bs.sales_area = 'RMA'
                                                    order by iess.insert_date desc) where rownum <= 200;


