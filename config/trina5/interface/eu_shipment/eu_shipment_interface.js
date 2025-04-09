function logmsg(msg) {
    common.getLogger("**********eu_shipment_interface.js**********").info(msg);
}

/**
 * 接收四期欧洲运单信息到系统中
 */
httpHandlers.get_eu_shipment = {
    post: function ($, httpRequest, httpResponse) {
        var logger = common.getLogger("===========eu_shipment_interface");
        var jsonText;//接收参数
        //返回报文map
        var respData = common.hashMap()
        var map = common.hashMap();
        //获取上游传输过来的运单信息
        jsonText = common.streamUtils.copyToString(httpRequest.getInputStream(), common.charsets.UTF_8);
        logger.info("==============接收到运单参数为================" + jsonText)

        var rows = JSON.parse(jsonText);
        var insert_list=common.arrayList()
        rows.forEach(function (row) {
            if (row.IS_SYNC=='0'){
                //表示需要新增
                var map=common.hashMap();
                map.put("shipment_no",row.SHIPMENT_XID)
                map.put("insert_date",common.isNullOrEmpty(row.INSERT_DATE) ? null :common.parseDateTime(row.INSERT_DATE, "yyyy-MM-dd HH:mm:ss"))
                map.put("update_date",common.isNullOrEmpty(row.UPDATE_DATE) ? null :common.parseDateTime(row.UPDATE_DATE, "yyyy-MM-dd HH:mm:ss"))
                map.put("insert_user",row.INSERT_USER)
                map.put("update_user",row.UPDATE_USER)
                map.put("execute_bu",'CMBU')
                map.put("order_base_no",row.ORDER_BASE_GID)
                map.put("order_type",row.PARCEL_ZONE.replace("海外","国际"))
                map.put("business_type",row.BUSINESS_TYPE)
                map.put("channel",row.SHIP_SALE_TYPE)
                map.put("quarter",row.RR_QUARTER)
                map.put("sales_area",row.ATTRIBUTE17)
                map.put("pi_no",row.ATTRIBUTE2)
                map.put("scp_onload_remark",row.SCP_ONLOAD_REMARK)
                map.put("clearing_company_erpid",row.ATTRIBUTE_NUMBER9)
                map.put("clearing_company",row.ATTRIBUTE3)
                map.put("cost_center",row.ATTRIBUTE4)
                map.put("eflow",row.ATTRIBUTE5)
                map.put("customer_name",row.ATTRIBUTE6)
                map.put("inco_term",row.INCO_TERM_GID)
                map.put("log_work_group",row.LOG_WORK_GROUP)
                map.put("shipment_name",row.SHIPMENT_NAME)
                map.put("hw_last_event_update",common.isNullOrEmpty(row.HW_LAST_EVENT_UPDATE) ? null :common.parseDateTime(row.HW_LAST_EVENT_UPDATE, "yyyy-MM-dd HH:mm:ss"))
                map.put("clearing_company_before",row.ATTRIBUTE3_BEFORE)
                map.put("inner_clearing_company",row.ATTRIBUTE3_INNER)
                map.put("is_back",row.IS_BACK)
                map.put("receipt_no",row.RECEIPT_NO)
                map.put("push_wms_flag",row.PUSH_WMS_FLAG)
                map.put("is_outgoing",row.IS_OUTGOING)
                map.put("total_outbound_power",row.TOTAL_OUTBOUND_POWER)
                map.put("item_goods",row.ITEM_GOODS)
                map.put("actual_eta_etd_time",row.ACTUAL_ETA_ETD_TIME)
                map.put("term_location_text",row.TERM_LOCATION_TEXT)
                map.put("transaction_path",row.TRANSACTION_PATH)
                map.put("terminal_trade_terms",row.TERMINAL_TRADE_TERMS)
                map.put("factory_trade_terms",row.FACTORY_TRADE_TERMS)
                map.put("shipping_line_code",row.ATTRIBUTE15)
                map.put("budget_number",row.ATTRIBUTE18)
                map.put("checkbook_mark",row.ATTRIBUTE_CURRENCY3)
                map.put("email_mark",row.ATTRIBUTE_NUMBER10)
                map.put("confirm_time",common.isNullOrEmpty(row.ATTRIBUTE_DATE10) ? null :common.parseDateTime(row.ATTRIBUTE_DATE10, "yyyy-MM-dd HH:mm:ss"))
                map.put("is_checkbook",row.CHECKBOOK)
                map.put("quotation_form",row.ATTRIBUTE_NUMBER3)
                map.put("shipment_type",row.ATTRIBUTE_NUMBER4)
                map.put("confirm_status",row.USER_DEFINED1_ICON_GID)
                map.put("transport_status",row.USER_DEFINED2_ICON_GID)
                map.put("settlement_stage",row.USER_DEFINED6_ICON_GID)
                map.put("log_email",row.LOG_EMAIL)
                map.put("source_location_name",row.SOURCE_LOCATION_GID)
                map.put("dest_location_name",row.DEST_LOCATION_GID)
                map.put("m_pol",row.M_POL)
                map.put("multimodal_transport",row.MULTIMODAL_TRANSPORT)
                map.put("container_pickup_loc_id",row.CONTAINER_PICKUP_LOC_GID)
                map.put("transit_port_name",row.TRANSIT_PORT)
                map.put("carrier",row.SERVPROV_GID)
                map.put("transport_mode",row.ATTRIBUTE_NUMBER5)
                map.put("equipment",row.FIRST_EQUIPMENT_GROUP_GID)
                map.put("rate_geo_id",row.RATE_GEO_GID)
                map.put("driver_name",row.ATTRIBUTE9)
                map.put("driver_tel",row.ATTRIBUTE10)
                map.put("truck_no",row.ATTRIBUTE11)
                map.put("warehouse_remark",row.ATTRIBUTE14)
                map.put("supplier_name",row.SERV_LOCATION_NAME)
                map.put("qty",row.TOTAL_ITEM_PACKAGE_COUNT)
                map.put("pallets",row.TOTAL_SHIP_UNIT_COUNT)
                map.put("weight",row.TOTAL_WEIGHT)
                map.put("volume",row.TOTAL_VOLUME)
                map.put("shipowner",row.VESSEL_GID)
                map.put("f_vsl_voy",row.F_VSL_VOY)
                map.put("m_vsl_voy",row.ATTRIBUTE8)
                map.put("s_vsl_voy",row.S_VSL_VOY)
                map.put("bl_no",row.ATTRIBUTE1)
                map.put("booking_no",row.ATTRIBUTE12)
                map.put("container_no",row.ATTRIBUTE13)
                map.put("seal_no",row.ATTRIBUTE16)
                map.put("send_email_date",common.isNullOrEmpty(row.SEND_EMAIL_DATE) ? null :common.parseDateTime(row.SEND_EMAIL_DATE, "yyyy-MM-dd HH:mm:ss"))
                map.put("current_node",row.CURRENT_NODE)
                map.put("local_etd",common.isNullOrEmpty(row.ATTRIBUTE_DATE2) ? null :common.parseDateTime(row.ATTRIBUTE_DATE2, "yyyy-MM-dd HH:mm:ss"))
                map.put("empty_container_finish_time",common.isNullOrEmpty(row.EMPTY_CONTAINER_FINISH_TIME) ? null :common.parseDateTime(row.EMPTY_CONTAINER_FINISH_TIME, "yyyy-MM-dd HH:mm:ss"))
                map.put("empty_container_address",row.EMPTY_CONTAINER_ADDRESS)
                map.put("actual_arrival_factory_time",common.isNullOrEmpty(row.ACTUAL_ARRIVAL_FACTORY_TIME) ? null :common.parseDateTime(row.ACTUAL_ARRIVAL_FACTORY_TIME, "yyyy-MM-dd HH:mm:ss"))
                map.put("local_atd",common.isNullOrEmpty(row.ATTRIBUTE_DATE3) ? null :common.parseDateTime(row.ATTRIBUTE_DATE3, "yyyy-MM-dd HH:mm:ss"))
                map.put("local_eta",common.isNullOrEmpty(row.ATTRIBUTE_DATE4) ? null :common.parseDateTime(row.ATTRIBUTE_DATE4, "yyyy-MM-dd HH:mm:ss"))
                map.put("customer_sign_time",common.isNullOrEmpty(row.CUSTOMER_SIGN_TIME) ? null :common.parseDateTime(row.CUSTOMER_SIGN_TIME, "yyyy-MM-dd HH:mm:ss"))
                map.put("local_ata",common.isNullOrEmpty(row.ATTRIBUTE_DATE5) ? null :common.parseDateTime(row.ATTRIBUTE_DATE5, "yyyy-MM-dd HH:mm:ss"))
                map.put("actual_clearance_time",common.isNullOrEmpty(row.ACTUAL_CLEARANCE_TIME) ? null :common.parseDateTime(row.ACTUAL_CLEARANCE_TIME, "yyyy-MM-dd HH:mm:ss"))
                map.put("actual_shipment_time",common.isNullOrEmpty(row.ACTUAL_SHIPMENT_TIME) ? null :common.parseDateTime(row.ACTUAL_SHIPMENT_TIME, "yyyy-MM-dd HH:mm:ss"))
                map.put("m_etd",common.isNullOrEmpty(row.M_ETD) ? null :common.parseDateTime(row.M_ETD, "yyyy-MM-dd HH:mm:ss"))
                map.put("f_etd",common.isNullOrEmpty(row.ATTRIBUTE_DATE6) ? null :common.parseDateTime(row.ATTRIBUTE_DATE6, "yyyy-MM-dd HH:mm:ss"))
                map.put("m_atd",common.isNullOrEmpty(row.M_ATD) ? null :common.parseDateTime(row.M_ATD, "yyyy-MM-dd HH:mm:ss"))
                map.put("m_eta",common.isNullOrEmpty(row.ATTRIBUTE_DATE8) ? null :common.parseDateTime(row.ATTRIBUTE_DATE8, "yyyy-MM-dd HH:mm:ss"))
                map.put("f_eta",common.isNullOrEmpty(row.F_ETA) ? null :common.parseDateTime(row.F_ETA, "yyyy-MM-dd HH:mm:ss"))
                map.put("m_ata",common.isNullOrEmpty(row.ATTRIBUTE_DATE9) ? null :common.parseDateTime(row.ATTRIBUTE_DATE9, "yyyy-MM-dd HH:mm:ss"))
                map.put("f_ata",common.isNullOrEmpty(row.F_ATA) ? null :common.parseDateTime(row.F_ATA, "yyyy-MM-dd HH:mm:ss"))
                map.put("destination_pickup_time",common.isNullOrEmpty(row.DESTINATION_PICKUP_TIME) ? null :common.parseDateTime(row.DESTINATION_PICKUP_TIME, "yyyy-MM-dd HH:mm:ss"))
                map.put("back_empty_box_time",common.isNullOrEmpty(row.BACK_EMPTY_BOX_TIME) ? null :common.parseDateTime(row.BACK_EMPTY_BOX_TIME, "yyyy-MM-dd HH:mm:ss"))
                map.put("start_time",common.isNullOrEmpty(row.START_TIME) ? null :common.parseDateTime(row.START_TIME, "yyyy-MM-dd HH:mm:ss"))
                map.put("cut_off_time",common.isNullOrEmpty(row.CY_EXP_DATE) ? null :common.parseDateTime(row.CY_EXP_DATE, "yyyy-MM-dd HH:mm:ss"))
                map.put("total_actual_cost",row.TOTAL_ACTUAL_COST)
                map.put("total_autual_cost_base",row.TOTAL_ACTUAL_COST_BASE==null?null:parseFloat(row.TOTAL_ACTUAL_COST_BASE))
                map.put("adjustment",row.ATTRIBUTE_CURRENCY1)
                map.put("total_base_cost",row.ATTRIBUTE_CURRENCY2)
                map.put("rate",row.RATE_GEO_ATTRIBUTE11)
                map.put("rate_group",row.RATE_GEO_ATTRIBUTE20)
                map.put("ship_sumcostdetail",row.SHIP_SUMCOSTDETAIL)
                map.put("s_no_count",row.ATTRIBUTE_NUMBER6)
                map.put("rate_type",row.ATTRIBUTE20)
                map.put("audit_status",row.USER_DEFINED4_ICON_GID)
                map.put("log_audit_status",row.USER_DEFINED3_ICON_GID)
                map.put("log_audit_user",row.LOG_AUDIT_USER)
                map.put("pur_audit_user",row.PUR_AUDIT_USER)
                map.put("fin_audit_user",row.FIN_AUDIT_USER)
                map.put("fin1_audit_user",row.FIN1_AUDIT_USER)
                map.put("log_audit_date",common.isNullOrEmpty(row.LOG_AUDIT_DATE) ? null :common.parseDateTime(row.LOG_AUDIT_DATE, "yyyy-MM-dd HH:mm:ss"))
                map.put("fin_audit_date",common.isNullOrEmpty(row.FIN_AUDIT_DATE) ? null :common.parseDateTime(row.FIN_AUDIT_DATE, "yyyy-MM-dd HH:mm:ss"))
                map.put("pur_audit_date",common.isNullOrEmpty(row.PUR_AUDIT_DATE) ? null :common.parseDateTime(row.PUR_AUDIT_DATE, "yyyy-MM-dd HH:mm:ss"))
                map.put("fin1_audit_date",common.isNullOrEmpty(row.FIN1_AUDIT_DATE) ? null :common.parseDateTime(row.FIN1_AUDIT_DATE, "yyyy-MM-dd HH:mm:ss"))
                map.put("approval_opinion",row.REMARK)
                map.put("cus_audit_user",row.CUS_AUDIT_USER)
                map.put("cus_audit_date",common.isNullOrEmpty(row.CUS_AUDIT_DATE) ? null :common.parseDateTime(row.CUS_AUDIT_DATE, "yyyy-MM-dd HH:mm:ss"))
                map.put("doc_audit_user",row.DOC_AUDIT_USER)
                map.put("doc_audit_date",common.isNullOrEmpty(row.DOC_AUDIT_DATE) ? null :common.parseDateTime(row.DOC_AUDIT_DATE, "yyyy-MM-dd HH:mm:ss"))
                map.put("hainan_clearing_company",row.HAINAN_ATTRIBUTE1)
                map.put("hainan_budget_number",row.HAINAN_ATTRIBUTE2)
                map.put("hainan_new_cost",row.HAINAN_ATTRIBUTE_NUMBER1)
                map.put("hainan_ori_cost",row.HAINAN_ATTRIBUTE_NUMBER2)
                map.put("hainan_limit_code_id",row.HAINAN_ATTRIBUTE_NUMBER3)
                map.put("hainan_erp_id",row.HAINAN_ATTRIBUTE_NUMBER4)
                map.put("hainan_occupation_quota",row.HAINAN_ATTRIBUTE_NUMBER5)
                map.put("hainan_positive_exchange_rate",row.HAINAN_ATTRIBUTE_NUMBER6)
                map.put("hainan_reverse_exchange_rate",row.HAINAN_ATTRIBUTE_NUMBER7)
                map.put("hainan_additive_ratio",row.HAINAN_ATTRIBUTE_NUMBER8)
                map.put("total_trans_cost",row.TOTAL_TRANS_COST)
                map.put("currency",row.TOTAL_TRANS_COST_CURRENCY_GID)
                map.put("hn_operations_user",row.HN_OPERATIONS_USER)
                map.put("hn_operations_date",common.isNullOrEmpty(row.HN_OPERATIONS_DATE) ? null :common.parseDateTime(row.HN_OPERATIONS_DATE, "yyyy-MM-dd HH:mm:ss"))
                map.put("query_id",row.QUERY_ID)
                map.put("whether_subscribed",row.WHETHER_SUBSCRIBED)
                map.put("subscription_date",common.isNullOrEmpty(row.SUBSCRIPTION_DATE) ? null :common.parseDateTime(row.SUBSCRIPTION_DATE, "yyyy-MM-dd HH:mm:ss"))
                map.put("expected_arrival_factory_time",common.isNullOrEmpty(row.PLAN_ARRIVAL_TIME) ? null :common.parseDateTime(row.PLAN_ARRIVAL_TIME, "yyyy-MM-dd HH:mm:ss"))
                map.put("pod_file",row.POD_FILE)
                map.put("is_old_system","1")
                insert_list.add(map)
            }else{
                //表示需要删除
                var sp_list=$.queryService.select("tm_trina4_shipment").eq("shipment_no",row.SHIPMENT_XID).findAll("id")
                if (sp_list.size()>0){
                    $.queryService.delete("tm_trina4_shipment").eq("shipment_no",row.SHIPMENT_XID).execute();
                }
            }
        })
        logmsg("========插入数量为"+insert_list.length)
        logmsg("========插入数据为"+common.toJson(insert_list))
        if (insert_list.length){
            $.queryService.batchInsert("tm_trina4_shipment", insert_list);
        }
        //定义返回数据参数
        respData.put("Result",'200');
        respData.put("Message",'操作成功');
        //返回报文
        httpResponse.addHeader('Content-Type', 'application/json');
        httpResponse.writer.println(common.toJson(respData));
        //调用过公共日志接口方法
    }
}

httpHandlers.get_old_lw_pod = {
    post: function ($, httpRequest, httpResponse) {
        var logger = common.getLogger("===========eu_shipment_interface");
        var jsonText;//接收参数
        //返回报文map
        var respData = common.hashMap()
        var map = common.hashMap();
        //获取上游传输过来的运单信息
        jsonText = common.streamUtils.copyToString(httpRequest.getInputStream(), common.charsets.UTF_8);
        logger.info("==============接收到pod参数为================" + jsonText)

        var rows = JSON.parse(jsonText);
        var insert_list=common.arrayList()
        rows.forEach(function (row) {
            var map=common.hashMap();
            map.put("pod_no",row.POD_NO)
            map.put("shipment_no",common.isNullOrEmpty(row.SHIPMENT_GID) ? null :row.SHIPMENT_GID.toString().replace("TRINA.",""))
            map.put("pod_type",row.POD_TYPE)
            map.put("pod_count",row.POD_COUNT)
            map.put("pod_status",row.POD_STATUS)
            map.put("erp_status",row.ERP_STATUS)
            map.put("reason",row.REASON)
            map.put("return_user",row.RETURN_USER)
            map.put("image_group",row.IMAGE_GROUP)
            map.put("source_location_name",row.SOURCE_LOCATION_NAME)
            map.put("dest_location_name",row.DEST_LOCATION_NAME)
            map.put("servprov_name",row.SERVPROV_NAME)
            map.put("pi",row.PI)
            map.put("so",row.SO)
            map.put("create_user",row.CREATE_USER)
            map.put("sign_qty",row.SIGN_QTY)
            map.put("sf_status",row.SF_STATUS)
            map.put("sf_return",row.SF_RETURN)
            map.put("insert_date",common.isNullOrEmpty(row.INSERT_DATE) ? null :common.parseDateTime(row.INSERT_DATE, "yyyy-MM-dd HH:mm:ss"))
            map.put("update_date",common.isNullOrEmpty(row.UPDATE_DATE) ? null :common.parseDateTime(row.UPDATE_DATE, "yyyy-MM-dd HH:mm:ss"))
            map.put("insert_user",row.INSERT_USER)
            map.put("update_user",row.UPDATE_USER)
            insert_list.add(map)
        })
        logmsg("========插入pod数量为"+insert_list.length)
        if (insert_list.length){
           $.queryService.batchInsert("tm_trina4_lw_pod", insert_list);
        }
        //定义返回数据参数
        respData.put("Result",'200');
        respData.put("Message",'操作成功');
        //返回报文
        httpResponse.addHeader('Content-Type', 'application/json');
        httpResponse.writer.println(common.toJson(respData));
    }
}

httpHandlers.get_shipment_loadbox_otm = {
    post: function ($, httpRequest, httpResponse) {
        var logger = common.getLogger("===========eu_shipment_interface");
        var jsonText;//接收参数
        //返回报文map
        var respData = common.hashMap()
        var map = common.hashMap();
        //获取上游传输过来的运单信息
        jsonText = common.streamUtils.copyToString(httpRequest.getInputStream(), common.charsets.UTF_8);
        logger.info("==============接收到装箱明细otm参数为================" + jsonText)

        var rows = JSON.parse(jsonText);
        var insert_list=common.arrayList()
        rows.forEach(function (row) {
            var map=common.hashMap();
            map.put("shipment_no",row.SHIPMENTID)
            map.put("bl",row.BL)
            map.put("lotno",row.LOTNO)
            map.put("pi",row.PI)
            map.put("type",row.TYPE)
            map.put("power",row.POWER)
            map.put("qty",row.QTY)
            map.put("partno",row.PARTNO)
            map.put("totalvol",row.TOTALVOL)
            map.put("warehouse",row.WAREHOUSE)
            map.put("warehouse_type",row.WAREHOUSE_TYPE)
            map.put("containerno",row.CONTAINERNO)
            map.put("sealno",row.SEALNO)
            map.put("tareweight",row.TAREWEIGHT)
            map.put("truckno",row.TRUCKNO)
            map.put("loadtime",common.isNullOrEmpty(row.LOADTIME) ? null :common.parseDateTime(row.LOADTIME, "yyyy-MM-dd HH:mm:ss"))
            map.put("leavetime",common.isNullOrEmpty(row.LEAVETIME) ? null :common.parseDateTime(row.LEAVETIME, "yyyy-MM-dd HH:mm:ss"))
            map.put("pkgs",row.PKGS)
            map.put("gw",row.GW)
            map.put("mea",row.MEA)
            map.put("remark",row.REMARK)
            map.put("destlocation",row.DESTLOCATION)
            map.put("podno",row.PODNO)
            map.put("parcel_zone",row.PARCEL_ZONE)
            map.put("clearing_company",row.CLEARING_COMPANY)
            map.put("clearing_company_erpid",row.CLEARING_COMPANY_ERPID)
            map.put("clearing_company_name",row.CLEARING_COMPANY_NAME)
            map.put("so",row.SO)
            map.put("so_line",row.SO_LINE)
            map.put("bill_type",row.BILL_TYPE)
            map.put("creat_team",row.CREAT_TEAM)
            map.put("create_user",row.CREATE_USER)
            map.put("servprov",row.SERVPROV)
            map.put("servprov_name",row.SERVPROV_NAME)
            map.put("wms_servprov",row.WMS_SERVPROV)
            map.put("wms_servprov_name",row.WMS_SERVPROV_NAME)
            map.put("agent_code",row.AGENT_CODE)
            map.put("agent_name",row.AGENT_NAME)
            map.put("insert_date",common.isNullOrEmpty(row.INSERT_DATE) ? null :common.parseDateTime(row.INSERT_DATE, "yyyy-MM-dd HH:mm:ss"))
            map.put("update_date",common.isNullOrEmpty(row.UPDATE_DATE) ? null :common.parseDateTime(row.UPDATE_DATE, "yyyy-MM-dd HH:mm:ss"))
            map.put("insert_user",row.INSERT_USER)
            map.put("update_user",row.UPDATE_USER)
            insert_list.add(map)
        })
        logmsg("========插入装箱明细otm数量为"+insert_list.length)
        if (insert_list.length){
            $.queryService.batchInsert("tm_shipment_loadbox_otm", insert_list);
        }
        //定义返回数据参数
        respData.put("Result",'200');
        respData.put("Message",'操作成功');
        //返回报文
        httpResponse.addHeader('Content-Type', 'application/json');
        httpResponse.writer.println(common.toJson(respData));
    }
}

httpHandlers.get_shipment_loadbox = {
    post: function ($, httpRequest, httpResponse) {
        var logger = common.getLogger("===========eu_shipment_interface");
        var jsonText;//接收参数
        //返回报文map
        var respData = common.hashMap()
        var map = common.hashMap();
        //获取上游传输过来的运单信息
        jsonText = common.streamUtils.copyToString(httpRequest.getInputStream(), common.charsets.UTF_8);
        logger.info("==============接收到装箱明细参数为================" + jsonText)

        var rows = JSON.parse(jsonText);
        var insert_list=common.arrayList()
        rows.forEach(function (row) {
            var map=common.hashMap();
            map.put("shipment_no",row.SHIPMENTID)
            map.put("bl_no",row.BL)
            map.put("lot_no",row.LOTNO)
            map.put("pi_number",row.PI)
            map.put("type",row.TYPE)
            map.put("power",row.POWER)
            map.put("qty",row.QTY)
            map.put("part_no",row.PARTNO)
            map.put("total_vol",row.TOTALVOL)
            map.put("warehouse",row.WAREHOUSE)
            map.put("reservoir_area",row.WAREHOUSE_TYPE)
            map.put("container_no",row.CONTAINERNO)
            map.put("seal_no",row.SEALNO)
            map.put("tare_weight",row.TAREWEIGHT)
            map.put("truck_no",row.TRUCKNO)
            map.put("load_start_time",common.isNullOrEmpty(row.LOADTIME) ? null :common.parseDateTime(row.LOADTIME, "yyyy-MM-dd HH:mm:ss"))
            map.put("leave_time",common.isNullOrEmpty(row.LEAVETIME) ? null :common.parseDateTime(row.LEAVETIME, "yyyy-MM-dd HH:mm:ss"))
            map.put("pkgs",row.PKGS)
            map.put("gw",row.GW)
            map.put("volume",row.MEA)
            map.put("remark",row.REMARK)
            map.put("dest_location_name",row.DESTLOCATION)
            map.put("pod_no",row.PODNO)
            map.put("parcel_zone",row.PARCEL_ZONE)
            map.put("clearing_company",row.CLEARING_COMPANY)
            map.put("clearing_company_erpid",row.CLEARING_COMPANY_ERPID)
            map.put("clearing_company_name",row.CLEARING_COMPANY_NAME)
            map.put("so",row.SO)
            map.put("so_line",row.SO_LINE)
            map.put("bill_type",row.BILL_TYPE)
            map.put("creat_team",row.CREAT_TEAM)
            map.put("create_user",row.CREATE_USER)
            map.put("servprov",row.SERVPROV)
            map.put("servprov_name",row.SERVPROV_NAME)
            map.put("wms_servprov",row.WMS_SERVPROV)
            map.put("wms_servprov_name",row.WMS_SERVPROV_NAME)
            map.put("agent_code",row.AGENT_CODE)
            map.put("agent_name",row.AGENT_NAME)
            map.put("customer",row.CUSTOMER)
            map.put("reservation_number",row.RESERVATION_NUMBER)
            map.put("insert_date",common.isNullOrEmpty(row.INSERT_DATE) ? null :common.parseDateTime(row.INSERT_DATE, "yyyy-MM-dd HH:mm:ss"))
            map.put("update_date",common.isNullOrEmpty(row.UPDATE_DATE) ? null :common.parseDateTime(row.UPDATE_DATE, "yyyy-MM-dd HH:mm:ss"))
            map.put("insert_user",row.INSERT_USER)
            map.put("update_user",row.UPDATE_USER)
            insert_list.add(map)
        })
        logmsg("========插入装箱明细数量为"+insert_list.length)
        if (insert_list.length){
            $.queryService.batchInsert("tm_trina4_shipment_loadbox", insert_list);
        }
        //定义返回数据参数
        respData.put("Result",'200');
        respData.put("Message",'操作成功');
        //返回报文
        httpResponse.addHeader('Content-Type', 'application/json');
        httpResponse.writer.println(common.toJson(respData));
    }
}