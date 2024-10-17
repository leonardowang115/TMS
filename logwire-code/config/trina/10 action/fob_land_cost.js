function logmsg(msg) {
  common.getLogger("*******fob_land_cost*******").info(msg);
}

var CallableStatementCreator = Java.type('org.springframework.jdbc.core.CallableStatementCreator')
var CallableStatementCallback = Java.type('org.springframework.jdbc.core.CallableStatementCallback')

//FOB陆运费用导入
actions.fob_land_cost_insert = function($,namespace,request,response){
  logmsg("===========" +  (new Date().toLocaleDateString()).replaceAll('-',''))
  var queryName = namespace;
  var actionData = request.body;
  var rows =actionData.selectedRows;
  var shipment_attribute3_map = common.hashMap();
  var ship_attribute4_map = common.hashMap();
  var msg = common.arrayList()
  var wrong_delivery = common.arrayList();
  logmsg("=========rows========" + rows)
  if (rows.size() <= 0) {
    throw "未读取到数据，请检查导入文件是否和模板一致！"
  }

  var data_map = common.hashMap();
  var shipment_map = common.hashMap();
  for (var j = 0; j < rows.length; j++) {
    var row = rows[j];
    var header1 = row.header;
    logmsg("=========header1========" + header1)
    logmsg("=========header1.shipment_xid========" + header1.shipment_xid)
    if (!data_map[header1.shipment_xid]) {
      var list = common.arrayList();
      list.add(header1);
      data_map[rows[j].header.shipment_xid] = list;
    }else {
      data_map[rows[j].header.shipment_xid].add(header1)
    }
    if (!shipment_map[header1.shipment_xid]) {
      var sql1 = "select * from (select max(orl.packaged_item_gid) as packaged_item_gid, glog_util.remove_domain(orr.dest_location_gid) as dest_location_xid, ship.shipment_gid,ship.inco_term_gid,ship.attribute_number5,NVL(ship.t_actual_cost_currency_gid,'CNY') as v_t_currency_gid, NVL(ship.start_time, sysdate - 1 / 3) as v_exchange_date,ship.user_defined6_icon_gid as user_defined6_icon_gid from order_release_line orl left join order_release orr on orr.order_release_gid = orl.order_release_gid left join order_movement om on om.order_release_gid = orr.order_release_gid left join shipment ship on ship.shipment_gid = om.shipment_gid group by ship.shipment_gid,ship.inco_term_gid,orr.dest_location_gid,ship.attribute_number5,ship.t_actual_cost_currency_gid,ship.start_time,ship.user_defined6_icon_gid) where shipment_gid = 'TRINA."+ header1.shipment_xid +"' and inco_term_gid = 'FOB' and attribute_number5 = 1"
      logmsg("=========sql1========" + sql1)
      var shipmentss = $.queryService.jdbcTemplate.queryForList(sql1);
      shipment_map[rows[j].header.shipment_xid] = shipmentss;
    }
  }
  logmsg("=========data_map========" + data_map)
  logmsg("=========shipment_map========" + shipment_map)

  for (var key in data_map) {
    var list1 = data_map.get(key)
    var shipments = shipment_map.get(key)
    logmsg("=========key========" + key)
    logmsg("=========list1========" + list1)
    // 1、清除旧费用
    var del_sc_sql = "delete from shipment_cost where shipment_gid = 'TRINA."+ key +"' and cost_type = 'A'";
    logmsg("=========del_sc_sql========" + del_sc_sql)
    $.queryService.jdbcTemplate.update(del_sc_sql);
    var update_ship_sql = "update shipment set total_actual_cost = planned_cost,t_actual_cost_currency_gid = planned_cost_currency_gid,total_actual_cost_base = planned_cost_base where shipment_gid = '"+ key +"'";
    logmsg("=========update_ship_sql========" + update_ship_sql)
    $.queryService.jdbcTemplate.update(update_ship_sql);

    for (var i = 0; i < list1.length; i++) {
      var header = list1[i]
      // for (var i = 0; i < rows.length; i++) {
        // var row = rows[i];
        // var header = row.header;
          var shipment_xid = header.shipment_xid;
          logmsg("=========header========" + header)
          // var shipments = common.arrayList()
          // 2、导入数据校验
          if (_isNullOrEmpty(header.shipment_xid)) {
            msg.add("第" + (header._row_num+1) + "行的运单号不能为空");
            logmsg("=========1111111========")
            continue;
          }else {
            if (shipments.size()<=0) {
              var sql1 = "select * from (select max(orl.packaged_item_gid) as packaged_item_gid, glog_util.remove_domain(orr.dest_location_gid) as dest_location_xid, ship.shipment_gid,ship.inco_term_gid,ship.attribute_number5,NVL(ship.t_actual_cost_currency_gid,'CNY') as v_t_currency_gid, NVL(ship.start_time, sysdate - 1 / 3) as v_exchange_date,ship.user_defined6_icon_gid as user_defined6_icon_gid from order_release_line orl left join order_release orr on orr.order_release_gid = orl.order_release_gid left join order_movement om on om.order_release_gid = orr.order_release_gid left join shipment ship on ship.shipment_gid = om.shipment_gid group by ship.shipment_gid,ship.inco_term_gid,orr.dest_location_gid,ship.attribute_number5,ship.t_actual_cost_currency_gid,ship.start_time,ship.user_defined6_icon_gid) where shipment_gid = 'TRINA."+ shipment_xid +"' and inco_term_gid = 'FOB' and attribute_number5 = 1"
              // ship.planned_cost,ship.planned_cost_currency_gid,ship.planned_cost_base
              logmsg("=========sql1========" + sql1)
              shipments = $.queryService.jdbcTemplate.queryForList(sql1);
            }
            logmsg("=========shipments========" + shipments)
            logmsg("=========$.user.username========" + $.user.username)
            if (shipments.size()<=0) {
              msg.add("第" + (header._row_num+1) + "行运单号:["+ shipment_xid +"],查无此号");
              wrong_delivery.add(shipment_xid);
              common.fob_land_wrong_info_insert($,shipment_xid,"查无此号");
              logmsg("=========2222222========")
              continue;
            }else if (shipments[0].user_defined6_icon_gid != 'TRINA.SER_AUDIT') {
              msg.add("第" + (header._row_num+1) + "行运单:["+ shipment_xid +"]的处理阶段不是承运商");
              wrong_delivery.add(shipment_xid);
              common.fob_land_wrong_info_insert($,shipment_xid,"处理阶段不是承运商");
              logmsg("=========2222222========")
              continue;
            }
          }
          // if (_isNullOrEmpty(header.attribute1)) {
            //   msg.add("第" + (header._row_num+1) + "行的提单号不能为空");
            // }
            if (_isNullOrEmpty(header.attribute3)) {
              msg.add("第" + (header._row_num+1) + "行的结算公司不能为空");
              wrong_delivery.add(shipment_xid);
              common.fob_land_wrong_info_insert($,shipment_xid,"结算公司不能为空");
              logmsg("=========3333333========")
              continue;
            }

            if (!_isNullOrEmpty(header.inland_cost)) {
              if (!/^(\-|\+)?\d+(\.\d+)?$/.test(header.inland_cost.toString())) {
                msg.add("第" + (header._row_num+1) + "行的国内陆运费用不合规");
                wrong_delivery.add(shipment_xid);
                common.fob_land_wrong_info_insert($,shipment_xid,"国内陆运费用不合规");
                logmsg("=========44444441========")
                continue;
              }
              if (_isNullOrEmpty(header.inland_cost_currency)) {
                msg.add("第" + (header._row_num+1) + "行的国内陆运费用有值时，对应币种不能为空");
                wrong_delivery.add(shipment_xid);
                common.fob_land_wrong_info_insert($,shipment_xid,"国内陆运费用有值时，对应币种不能为空");
                logmsg("=========44444442========")
                continue;
              }
            }

            if (!_isNullOrEmpty(header.inland_unusual_cost)) {
              if (!/^(\-|\+)?\d+(\.\d+)?$/.test(header.inland_unusual_cost.toString())) {
                msg.add("第" + (header._row_num+1) + "行的国内异常费用不合规");
                common.fob_land_wrong_info_insert($,shipment_xid,"国内异常费用不合规");
                wrong_delivery.add(shipment_xid);
                logmsg("=========55555551========")
                continue;
              }
              if (_isNullOrEmpty(header.inland_unusual_cost_currency)) {
                msg.add("第" + (header._row_num+1) + "行的国内异常费用有值时，对应币种不能为空");
                common.fob_land_wrong_info_insert($,shipment_xid,"国内异常费用有值时，对应币种不能为空");
                wrong_delivery.add(shipment_xid);
                logmsg("=========55555552========")
                continue;
              }
            }

            if (!_isNullOrEmpty(header.overland_cost)) {
              if (!/^(\-|\+)?\d+(\.\d+)?$/.test(header.overland_cost.toString())) {
                msg.add("第" + (header._row_num+1) + "行的国外陆运费用不合规");
                common.fob_land_wrong_info_insert($,shipment_xid,"国外陆运费用不合规");
                wrong_delivery.add(shipment_xid);
                logmsg("=========66666661========")
                continue;
              }
              if (_isNullOrEmpty(header.overland_cost_currency)) {
                msg.add("第" + (header._row_num+1) + "行的国外陆运费用有值时，对应币种不能为空");
                common.fob_land_wrong_info_insert($,shipment_xid,"国外陆运费用有值时，对应币种不能为空");
                wrong_delivery.add(shipment_xid);
                logmsg("=========66666662========")
                continue;
              }
            }

            if (!_isNullOrEmpty(header.overland_unusual_cost)) {
              if (!/^(\-|\+)?\d+(\.\d+)?$/.test(header.overland_unusual_cost.toString())) {
                msg.add("第" + (header._row_num+1) + "行的国外异常费用币种不合规");
                common.fob_land_wrong_info_insert($,shipment_xid,"国外异常费用币种不合规");
                wrong_delivery.add(shipment_xid);
                logmsg("=========77777771========")
                continue;
              }
              if (_isNullOrEmpty(header.overland_unusual_cost_currency)) {
                msg.add("第" + (header._row_num+1) + "行的国外异常费用有值时，对应币种不能为空");
                common.fob_land_wrong_info_insert($,shipment_xid,"国外异常费用有值时，对应币种不能为空");
                wrong_delivery.add(shipment_xid);
                logmsg("=========77777772========")
                continue;
              }
            }

            // 3、校验-根据订单目的地查询内部结算公司-有效--订单导入有校验，该校验可以省略
            var base_company = $.queryService.select("basemodel").eq("query_type","DEST_LOC_TO_CLEARING_COMPANY_INTERNAL").eq("sou1",shipments[0].dest_location_xid).findAll();
            logmsg("=========base_company========" + base_company)
            if (base_company.size() <= 0) {
              msg.add("第" + (header._row_num+1) + "行,根据该订单的目的地查询不到结算公司");
              wrong_delivery.add(shipment_xid);
              common.fob_land_wrong_info_insert($,shipment_xid,"根据该订单的目的地查询不到结算公司");
              logmsg("=========8888888========")
              continue;
            }

            // 4、执行存储过程，插入shipment_cost
            $.queryService.jdbcTemplate.execute(
              new CallableStatementCreator({
                createCallableStatement: function(con) {
                  try {
                    var cs = con.prepareCall('{call glogowner.XX_P_TRINA_COST_LW_FOB_TL(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)}')
                    cs.setString(1, shipments[0].shipment_gid) //SHIPMENT_GID
                    cs.setString(2, header.attribute3)//结算公司
                    cs.setString(3, isNullOr0(header.inland_cost) ? '0' : header.inland_cost.toString())//内陆运费
                    cs.setString(4, isNullOr0(header.inland_cost_currency) ? 'CNY' : header.inland_cost_currency.toString())//内陆运费币种
                    cs.setString(5, isNullOr0(header.inland_unusual_cost) ? '0' : header.inland_unusual_cost.toString())//国内异常费用
                    cs.setString(6, isNullOr0(header.inland_unusual_cost_currency) ? 'CNY' : header.inland_unusual_cost_currency.toString())//国内异常费用币种
                    cs.setString(7, isNullOr0(header.overland_cost) ? '0' : header.overland_cost.toString())//国外内陆运费
                    cs.setString(8, isNullOr0(header.overland_cost_currency) ? 'CNY' : header.overland_cost_currency.toString())//国外内陆运费币种
                    cs.setString(9, isNullOr0(header.overland_unusual_cost) ? '0' : header.overland_unusual_cost.toString())//国外异常费用
                    cs.setString(10, isNullOr0(header.overland_unusual_cost_currency) ? 'CNY' : header.overland_unusual_cost_currency.toString())//国外异常费用币种
                    cs.setString(11, $.userName)//导入人GID
                    return cs
                  } catch(e) {
                    logmsg("调用存储过程XX_P_TRINA_COST_LW_FOB_TL异常:" + e);
                  }
                }
              }),
              new CallableStatementCallback({
                doInCallableStatement: function(cs) {
                  try {
                    cs.execute();  // 执行存储过程!

                    // 5、计算shipment总费用
                    var total_actual_cost = 0;
                    var total_actual_cost_base = 0;
                    var shipment_costs_sql = "SELECT SC.COST, SC.COST_GID, SC.COST_BASE, SC.IS_WEIGHTED  FROM SHIPMENT_COST SC WHERE SC.SHIPMENT_GID = '"+ shipments[0].shipment_gid +"' AND SC.IS_WEIGHTED = 'N' AND COST <> 0"
                    var shipment_costs =$.queryService.jdbcTemplate.queryForList(shipment_costs_sql);
                    for (var m = 0; m < shipment_costs.length; m++) {
                      total_actual_cost_base = total_actual_cost_base + shipment_costs[m].cost_base;
                      if (shipment_costs[m].cost_gid == shipments[0].v_t_currency_gid) {
                        total_actual_cost = total_actual_cost + shipment_costs[m].cost;
                      }else {
                        // 5.1、查询正向汇率
                        var exchange_rate_sql = "select exchange_rate from (select t.currency_exchange_rate_id, t.effective_date, t.exchange_rate from currency_exchange_rate t where to_currency_gid = '"+ shipments[0].cost_gid +"' and from_currency_gid = '"+ shipment_costs[m].v_t_currency_gid +"' and exchange_rate_gid = 'TRINA_DEFAULT' and to_date('"+ shipments[0].v_exchange_date.toString().split('.')[0] +"','yyyy-mm-dd hh24:mi:ss') >= effective_date order by effective_date desc) where rownum = 1"
                        logmsg("=========exchange_rate_sql========" + exchange_rate_sql)
                        var exchange_rate = $.queryService.jdbcTemplate.queryForList(exchange_rate_sql)
                        logmsg("=========exchange_rate========" + exchange_rate)

                        if (exchange_rate.size() <= 0) {
                          // 5.2、如果正向汇率查不到，则查询逆向汇率
                          var exchange_rate_sql2 = "select exchange_rate from (select t.currency_exchange_rate_id, t.effective_date, t.exchange_rate from currency_exchange_rate t where to_currency_gid = '"+ shipments[0].v_t_currency_gid +"' and from_currency_gid = '"+ shipment_costs[m].cost_gid +"' and exchange_rate_gid = 'TRINA_DEFAULT' and to_date('"+ shipments[0].v_exchange_date.toString().split('.')[0] +"','yyyy-mm-dd hh24:mi:ss') >= effective_date order by effective_date desc) where rownum = 1"
                          logmsg("=========exchange_rate_sql2========" + exchange_rate_sql2)
                          var exchange_rate2 = $.queryService.jdbcTemplate.queryForList(exchange_rate_sql2)
                          logmsg("=========exchange_rate2========" + exchange_rate2)

                          if (exchange_rate2.size() <= 0) {
                            //正逆汇率都找不到则报错;
                            msg.add("第" + (header._row_num+1) + "根据该运单的费用币种查询不到对应汇率");
                            wrong_delivery.add(shipment_xid);
                            common.fob_land_wrong_info_insert($,shipment_xid,"根据该运单的费用币种查询不到对应汇率");
                            logmsg("=========9999999========")
                          }else {
                            //找到了逆向汇率
                            total_actual_cost = total_actual_cost + shipment_costs[m].cost * exchange_rate2[0].exchange_rate;
                          }
                        }else {
                          //找到了正向汇率
                          total_actual_cost = total_actual_cost + shipment_costs[m].cost * (1 / exchange_rate[0].exchange_rate);
                        }
                      }
                    }

                    // 6、更新运单总费用
                    var shipment_update_sum_cost_sql = "update shipment set total_actual_cost = "+ total_actual_cost +",total_actual_cost_base = "+ total_actual_cost_base +" where shipment_gid = '"+ shipments[0].shipment_gid +"'";
                    logmsg("=========shipment_update_sum_cost_sql========" + shipment_update_sum_cost_sql)
                    $.queryService.jdbcTemplate.update(shipment_update_sum_cost_sql);

                    // 7、删除日志表
                    var delete_log_sql = "delete from tri_fob_land_cost_log where shipment_xid = '"+ shipment_xid +"'";
                    logmsg("=========delete_log_sql========" + delete_log_sql)
                    $.queryService.jdbcTemplate.update(delete_log_sql);

                  } catch(e) {
                    logmsg("存储过程调用失败!"+e);
                  } finally {
                    if (cs != null) cs.close();
                  }
                }
              })
            )
          // }
    }
  }

  var msgs = org.apache.commons.lang.StringUtils.join(msg.toArray(), ";\n\t")
  if (wrong_delivery.length <= 0) {
    response.code = 'none';
    response.message = "导入成功！"
  }else {
    response.messageType = "error"
    logger.debug('本次共导入'+rows.size()+'条数据，导入失败共'+wrong_delivery.length+'条，错误信息：'+msgs);
    response.message = '本次共导入'+rows.size()+'条数据，导入失败共'+wrong_delivery.length+'条，错误信息：'+msgs
  }
}

//订单确认导入错误信息存储方法
common.fob_land_wrong_info_insert = function($,shipment_xid,wrong_information) {
  logger.debug("=======fob_land_wrong_info_insert=======");
  logger.debug("=======shipment_xid=======" + shipment_xid);
  logger.debug("=======wrong_information=======" + wrong_information);
	if(shipment_xid){
    $.queryService.delete("fob_land_cost_log").eq("shipment_xid",shipment_xid).execute();
    var fob_land_cost_log = $.queryService.select("fob_land_cost_log").eq("shipment_xid",shipment_xid).findAll();
	  if(fob_land_cost_log.size()==0){
  		var map = common.hashMap();
  		map.put("shipment_xid",shipment_xid);
  		map.put("wrong_information",wrong_information);
  		$.queryService.insert("fob_land_cost_log",map);
	  }else {
	    $.queryService.createUpdate("fob_land_cost_log").set("wrong_information",wrong_information).eq("shipment_xid",shipment_xid).update();
	  }
	}
}

function isNullOr0(data) {
  if (data == null || data == undefined || data == '' || data == 0 || data == '0') {
    return true;
  }else {
    return false
  }
}
