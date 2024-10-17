function logmsg(msg) {
  common.getLogger("***actions.domestic_price_import***").info(msg);
}

var CallableStatementCreator = Java.type('org.springframework.jdbc.core.CallableStatementCreator')
var CallableStatementCallback = Java.type('org.springframework.jdbc.core.CallableStatementCallback')

/**
 * 国内大表格费率(城市-城市）
 * @param {*} $
 * @param {*} namespace
 * @param {*} request
 * @param {*} response
 */
actions.domestic_price_import = function($, namespace, request, response) {
    var logger = common.getLogger("actions.domestic_price_import")
    logger.info("====actions.domestic_price_import====start=" + $.now())

    try {
        //导入数据
        var rows = request.body.selectedRows;
        var aux = request.body.aux;
        // logger.info("====actions.domestic_price_import==========rows:" + rows);
        logger.info("====actions.domestic_price_import==========aux:" + aux);
        //query service
        var queryService = $.queryService;
        //导入用户
        var userName = $.userName;
        logger.info("====actions.domestic_price_import==========导入用户：" + userName);
        //获取导入文件名
        var fileName = aux.file;
        logger.info("====actions.domestic_price_import==========文件名" + fileName);
        //第一行数据
        var importDataRow1 = rows[0].get("header");
        //导入类型
        var importType = importDataRow1.get("import_type");
        logger.info("====actions.domestic_price_import====导入批次：" + importType);
        //导入批次
        var importBatch = userName + common.formatDateTime($.now(), "yyyyMMddHHmmss");
        logger.info("====actions.domestic_price_import====导入批次：" + importBatch);
        //导入日期
        var importDate = $.now();
        logger.info("====actions.domestic_price_import==========导入日期：" + importDate);
        //总数
        var totalCount = rows.length;
        logger.info("====actions.domestic_price_import==========总数" + totalCount);
        //插入header表
        var import_h_map = common.hashMap();
        var h_id_sql = "select tri_seq_domestic_price_id.nextval as id from dual";
        var h_id_list = $.queryService.jdbcTemplate.queryForList(h_id_sql);
        if (h_id_list.size() > 0) {
          import_h_map.put("id", h_id_list[0].id);
        }
        import_h_map.put("import_type", importType);
        import_h_map.put("import_batch", importBatch);
        import_h_map.put("import_date", importDate);
        import_h_map.put("file_name", fileName);
        import_h_map.put("total_count", totalCount);
        //插入数据
        queryService.insert("domestic_price_import_h", import_h_map)
        logger.info("====actions.domestic_pva zrice_import==========import_h_insert_result" + import_h_map);
        var h_id = import_h_map.get("id");
        //定义明细list
        var import_d_list = common.arrayList();
        //循环处理明细数据，构建list
        rows.forEach(function(row) {
            var import_d_map = row.get("header");
            import_d_map.put("h_id", h_id);
            import_d_list.add(import_d_map);

        });
        //插入detail
        queryService.batchInsert("domestic_price_import_d", import_d_list);


        //执行完成
        logger.info("====actions.domestic_price_import====end=" + $.now())
        response.message = '批量导入成功'
        response.code = 'refresh'
    } catch (error) {
        //执行错误
        logger.info("====actions.domestic_price_import====error=" + $.now())

        throw error
    }


}
actions.domestic_price_import.namespace = '*'
actions.domestic_price_import.action = 'domestic_price_import'

// 触发task方法
actions.domestic_price_to_task = function($, namespace, request, response) {
  logmsg("=========domestic_price_to_task=======开始=========");

  // 20230201 gaoyang 调用定时任务，异步触发存储过程-xx_p_trina_gndbg_lw
  var rows = request.body.selectedRows;
  var auxValues = request.body.aux;
  var user = $.userName;
  var TaskContext = Java.type("logwire.web.service.task.TaskContext");
  var ctx = new TaskContext($.user.tenant,"TRINA.PC","domestic_price_import_task");
  $.task(ctx, [rows,namespace,"domestic_price_to_task",auxValues,user]);

  response.code = "none";
  response.message = "提交成功，请稍后刷新页面查看结果";
  logmsg("=========domestic_price_to_task=======结束=========");
}
actions.domestic_price_to_task.namespace = '*'
actions.domestic_price_to_task.action = 'domestic_price_to_task'

// 插入费率表task
tasks.domestic_price_import_task = function($){
  logmsg("=========domestic_price_import_task=======开始=========");
  var domestic_price_import_h = $.queryService.select("domestic_price_import_h").in("status1","新建,失败").findAll();
  logmsg("=========domestic_price_import_h=========" + domestic_price_import_h);
  for (var i = 0; i < domestic_price_import_h.length; i++) {
    logmsg("=========domestic_price_import_h[i].id=========" + domestic_price_import_h[i].id);
    $.jdbcTemplate.update("call xx_p_trina_gndbg_lw("+ domestic_price_import_h[i].id +")");
    // $.queryService.jdbcTemplate.execute(
    //   new CallableStatementCreator({
    //     createCallableStatement: function(con) {
    //       try {
    //         var cs = con.prepareCall('{call xx_p_trina_gndbg_lw(?)}')
    //         // cs.setString(1, check_shipments1[i].attribute2)
    //         cs.setString(1, domestic_price_import_h[i].id)
    //         return cs
    //       } catch(e) {
    //         logmsg("调用存储过程check_pi异常", e);
    //       }
    //     }
    //   }),
    //   new CallableStatementCallback({
    //     doInCallableStatement: function(cs) {
    //       try {
    //         cs.execute();  // 执行存储过程!
    //         logmsg("执行存储过程返回结果--result------>")
    //       } catch(e) {
    //         logmsg("存储过程调用失败!"+e);
    //       } finally {
    //         if (cs != null) cs.close();
    //       }
    //     }
    //   })
    // )
  }
  logmsg("=========domestic_price_import_task=======结束=========");
}
