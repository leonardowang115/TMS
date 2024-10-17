function logmsg(msg){
  common.getLogger("********exchange_rate_task********").info(msg);
}

tasks.exchangeRateErpToTms = function ($, taskContext, args) {
  logmsg("==================exchangeRateErpToTms开始================")
  // var sql_erp_check_new = "select * from CUX_E2O_RATE_V@otm_TO_erp where creation_date not in (select creation_date from CURRENCY_EXCHANGE_RATE_CHECK group by creation_date)"
  var sql_erp_check_new = "select * from tri_cux_e20_rate_temp where creation_date not in (select creation_date from CURRENCY_EXCHANGE_RATE_CHECK group by creation_date)"
  logmsg("================sql_erp_check_new================" + sql_erp_check_new)
  var list_erp_check_new = $.queryService.jdbcTemplate.queryForList(sql_erp_check_new);
  logmsg("================list_erp_check_new================" + list_erp_check_new)
  if (list_erp_check_new.size() <= 0) {
    logmsg("=================无新增汇率数据=================")
  }else {
    logmsg("=================有新增汇率数据=================")
    for (var i = 0; i < list_erp_check_new.length; i++) {
      var currency_check_sql = "select * from currency where currency_gid = '"+ list_erp_check_new[i].from_currency +"'";
      logmsg("================currency_check_sql================" + currency_check_sql)
      var currency_check = $.queryService.jdbcTemplate.queryForList(currency_check_sql)
      logmsg("================currency_check================" + currency_check)
      if (currency_check.size()<=0) {
        var currency_insert_sql = "insert into currency(currency_gid,currency_xid,domain_name,insert_user,insert_date)values('"+ list_erp_check_new[i].from_currency +"','"+ list_erp_check_new[i].from_currency +"','PUBLIC','DBA.ADMIN',SYSDATE-1/3)"
        logmsg("================currency_insert_sql================" + currency_insert_sql)
        $.queryService.jdbcTemplate.update(currency_insert_sql)
      }
      var currency_check_sql1 = "select * from currency where currency_gid = '"+ list_erp_check_new[i].to_currency +"'";
      logmsg("================currency_check_sql1================" + currency_check_sql1)
      var currency_check1 = $.queryService.jdbcTemplate.queryForList(currency_check_sql1)
      logmsg("================currency_check1================" + currency_check1)
      if (currency_check1.size()<=0) {
        var currency_insert_sql = "insert into currency(currency_gid,currency_xid,domain_name,insert_user,insert_date)values('"+ list_erp_check_new[i].to_currency +"','"+ list_erp_check_new[i].to_currency +"','PUBLIC','DBA.ADMIN',SYSDATE-1/3)"
        logmsg("================currency_insert_sql================" + currency_insert_sql)
        $.queryService.jdbcTemplate.update(currency_insert_sql)
      }

      var currency_exchange_rate_map = common.hashMap();
      var currency_exchange_rate_check_map = common.hashMap();
      //1、新增exchange_rate_by_date表
      var exchange_rate_by_date_check_sql = "select 1 from exchange_rate_by_date where effective_date = to_date('"+ list_erp_check_new[i].conversion_date.toString().slice(0,10) +"', 'YYYY-MM-DD')";
      logmsg("================exchange_rate_by_date_check_sql================" + exchange_rate_by_date_check_sql)
      var exchange_rate_by_date_check_list = $.queryService.jdbcTemplate.queryForList(exchange_rate_by_date_check_sql);
      logmsg("================exchange_rate_by_date_check_list================" + exchange_rate_by_date_check_list)
      if (exchange_rate_by_date_check_list.size() <= 0 ) {
        var exchange_rate_by_date_insert = "insert into exchange_rate_by_date(exchange_rate_gid,effective_date,domain_name,insert_user,insert_date)values('TRINA_DEFAULT', to_date('"+ list_erp_check_new[i].conversion_date.toString().slice(0,10) +"', 'YYYY-MM-DD'), 'PUBLIC', 'DBA.ADMIN', SYSDATE-1/3)"
        logmsg("================exchange_rate_by_date_insert================" + exchange_rate_by_date_insert)
        $.queryService.jdbcTemplate.update(exchange_rate_by_date_insert);
      }
      //2、新增currency_exchange_rate表
      var currency_exchange_rate_id_sql = "select CURRENCY_EXCHANGE_RATE_CUR_SEQ.Nextval as currency_exchange_rate_id from dual";
      var currency_exchange_rate_id = $.queryService.jdbcTemplate.queryForList(currency_exchange_rate_id_sql);
      logmsg("==========currency_exchange_rate_id========" + currency_exchange_rate_id[0].currency_exchange_rate_id);

      var from_currency_check = list_erp_check_new[i].from_currency
      var to_currency_check = list_erp_check_new[i].to_currency
      if (list_erp_check_new[i].from_currency == 'RMB') {
        from_currency_check = 'CNY'
      }
      if (list_erp_check_new[i].to_currency == 'RMB') {
        to_currency_check = 'CNY'
      }
      var currency_exchange_rate_insert = "insert into currency_exchange_rate(currency_exchange_rate_id,exchange_rate_gid,effective_date,from_currency_gid,to_currency_gid,exchange_rate,domain_name,insert_user,insert_date)values('"+ currency_exchange_rate_id[0].currency_exchange_rate_id +"','TRINA_DEFAULT', to_date('"+ list_erp_check_new[i].conversion_date.toString().slice(0,10) +"', 'YYYY-MM-DD'), '"+ from_currency_check +"', '"+ to_currency_check +"', "+ parseFloat(list_erp_check_new[i].conversion_rate).toFixed(4) +", 'PUBLIC', 'DBA.ADMIN', SYSDATE-1/3)"
      logmsg("================currency_exchange_rate_insert================" + currency_exchange_rate_insert)
      $.queryService.jdbcTemplate.update(currency_exchange_rate_insert);
      //2、新增currency_exchange_rate_check表
      var currency_exchange_rate_check_insert = "insert into currency_exchange_rate_check(currency_exchange_rate_id,exchange_rate_gid,effective_date,from_currency_gid,to_currency_gid,exchange_rate,domain_name,insert_user,insert_date, creation_date) select '"+ currency_exchange_rate_id[0].currency_exchange_rate_id +"',exchange_rate_gid,effective_date,from_currency_gid,to_currency_gid,exchange_rate,domain_name,insert_user, SYSDATE-1/3, to_date('"+ list_erp_check_new[i].creation_date.toString().split('.')[0] +"', 'YYYY-MM-DD HH24:MI:SS') from currency_exchange_rate where rownum = 1 order by currency_exchange_rate_id desc"
      logmsg("================currency_exchange_rate_check_insert================" + currency_exchange_rate_check_insert)
      $.queryService.jdbcTemplate.update(currency_exchange_rate_check_insert);
    }
  }

  logmsg("==================exchangeRateErpToTms结束================")
}
