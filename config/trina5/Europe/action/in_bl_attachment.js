// 提单附件相关方法集合

// 根据国内运单生成提单附件表任务
tasks.cn_shipment_gen_bl = function ($, taskContext, args) {
    common.cn_shipment_gen_bl_attachemnt($);
}
tasks.cn_shipment_gen_bl.transaction = true;//加入事务控制

// 根据国内运单生成提单附件表方法
common.cn_shipment_gen_bl_attachemnt = function ($) {
    var sql = "select distinct bl_no from tri_tm_trina4_shipment t1 where (t1.sales_area='EU' or t1.sales_area='RMA') and t1.shipment_type='3' and exists (select 1 from tri_tm_trina4_shipment_loadbox b1 where  b1.shipment_no=t1.shipment_no) and not exists (select 1 from tri_in_bl_attachment b2 where b2.bl_no=t1.bl_no)";
    var blRows = $.jdbcTemplate.queryForList(sql); // 查询数据
    // common.getLogger("***日志示例***").info("sql:" + sql);
    // common.getLogger("***日志示例***").info("blRows:" + common.toJson(blRows));
    blRows.forEach(function (blRow) {
        if (blRow.bl_no) {
            var laNew = common.hashMap();
            laNew.bl_no = blRow.bl_no;
            $.queryService.insert("in_bl_attachment", laNew); // 插入数据
        }
    });
}
